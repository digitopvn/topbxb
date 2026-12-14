import assert from 'node:assert/strict'
import test from 'node:test'
import type { Actor } from '../src/shared.js'
import { validateAssignee, workTools } from '../src/work/index.js'
import { setup } from './fixtures.js'

async function workspace() {
  const { env, owner, other, member } = await setup()
  const call = (actor: Actor, name: string, input: Record<string, unknown> = {}) => {
    const op = workTools[name]
    return op.run(env, actor, op.input.parse(input))
  }
  await env.DB.batch([
    env.DB.prepare('INSERT INTO teams(id,org_id,name) VALUES(?,?,?)').bind('team', owner.orgId, 'Sản xuất'),
    env.DB.prepare('INSERT INTO team_members VALUES(?,?,?)').bind(owner.orgId, 'team', member.userId),
  ])
  const customer = await call(owner, 'customers_create', { name: 'Sao Mai', phone: '0900123456' })
  const project = await call(owner, 'projects_create', {
    name: 'Gala',
    team_ref: 'Sản xuất',
    customer_ref: customer.ref,
  })
  return { env, owner, other, member, call, customer, project }
}

test('Task actions distinguish direct read access, assignment, project management and read-only grants', async () => {
  const { owner, member, call } = await workspace()
  const row = await call(owner, 'tasks_create', { project_ref: 'Gala', title: 'Soundcheck' })
  const actions = async (actor: Actor) => {
    const [task] = (await call(actor, 'tasks_find')).items
    return [task.can_update, task.can_manage]
  }
  await call(owner, 'access_grant', {
    kind: 'task',
    ref: row.ref,
    subject_type: 'user',
    subject_ref: 'member',
    effect: 'allow',
    expected_version: 1,
  })
  assert.deepEqual(await actions(member), [false, false])
  assert.deepEqual(await actions(owner), [true, true])
  assert.deepEqual(await actions({ ...owner, scopes: ['work:read'] }), [false, false])
  await call(owner, 'tasks_assign', { task_ref: row.ref, assignee_ref: 'member', expected_version: 2 })
  assert.deepEqual(await actions(member), [true, false])
})

test('Only visible tasks enter rollups, relations, my day and activity. Project denial takes effect immediately.', async () => {
  const { owner, member, other, call, customer, project } = await workspace()
  const parent = await call(owner, 'tasks_create', { project_ref: 'Gala', title: 'Venue' })
  const child = await call(owner, 'tasks_create', {
    project_ref: 'Gala',
    title: 'Book venue',
    parent_ref: parent.ref,
    due_at: '2020-12-14T16:00:00+07:00',
    assignee_ref: 'member',
  })
  await call(owner, 'tasks_create', { project_ref: 'Gala', title: 'Private plan', assignee_ref: 'me' })
  assert.equal(child.due_at, '2020-12-14T09:00:00.000Z')
  await call(owner, 'relations_link', {
    from_kind: 'project',
    from_ref: project.ref,
    to_kind: 'customer',
    to_ref: customer.ref,
    expected_version: 1,
  })
  assert.equal(
    (await call(owner, 'relations_list', { kind: 'customer', ref: customer.ref })).items[0].ref,
    project.ref,
  )
  assert.equal((await call(member, 'relations_list', { kind: 'project', ref: project.ref })).items.length, 0)
  assert.equal((await call(member, 'projects_get', { project_ref: 'Gala' })).customer_ref, null)
  assert.equal((await call(member, 'my_day')).items[0].parent_ref, null)
  await assert.rejects(call(other, 'tasks_get', { task_ref: child.ref }), { code: 'NOT_FOUND' })
  await assert.rejects(
    call(member, 'tasks_assign', { task_ref: child.ref, assignee_ref: 'owner', expected_version: 1 }),
    { code: 'NOT_FOUND' },
  )
  await call(member, 'tasks_update', {
    task_ref: child.ref,
    status: 'blocked',
    note: 'Waiting for agreement',
    progress: 80,
    expected_version: 1,
  })
  const report = await call(member, 'reports_project', { project_ref: 'Gala' })
  assert.deepEqual([report.total, report.blocked, report.overdue, report.items.length], [1, 1, 1, 1])
  await call(member, 'tasks_complete', { task_ref: child.ref, expected_version: 2 })
  assert.equal((await call(owner, 'reports_team', { team_ref: 'team' })).progress, 50)
  assert.equal((await call(owner, 'tasks_get', { task_ref: parent.ref })).progress, 100)
  await call(member, 'tasks_reopen', { task_ref: child.ref, expected_version: 3 })
  await call(owner, 'access_grant', {
    kind: 'project',
    ref: project.ref,
    subject_type: 'user',
    subject_ref: 'member',
    effect: 'deny',
    expected_version: 2,
  })
  assert.equal((await call(member, 'my_day')).total, 0)
  await assert.rejects(
    call(member, 'tasks_comment', { task_ref: child.ref, note: 'After removal', expected_version: 4 }),
    { code: 'NOT_FOUND' },
  )
  await call(owner, 'access_revoke', {
    kind: 'project',
    ref: project.ref,
    subject_type: 'user',
    subject_ref: 'member',
    expected_version: 3,
  })
  assert.equal((await call(member, 'my_day')).total, 1)
  await call(owner, 'projects_archive', { project_ref: 'Gala', expected_version: 4 })
  assert.equal((await call(member, 'my_day')).total, 0)
  await call(owner, 'projects_restore', { project_ref: 'Gala', expected_version: 5 })
  assert.equal((await call(member, 'tasks_get', { task_ref: child.ref })).history.length, 4)
})

test('Concurrent edits emit one event. Invalid graph changes and duplicate contribution sources roll back.', async () => {
  const { env, owner, call } = await workspace()
  const first = await call(owner, 'tasks_create', { title: 'Film', project_ref: 'Gala' })
  const second = await call(owner, 'tasks_create', { title: 'Cut', project_ref: 'Gala', depends_on: [first.ref] })
  const update = { task_ref: first.ref, expected_version: 1 }
  await assert.rejects(call(owner, 'tasks_update', { ...update, depends_on: [second.ref] }), {
    code: 'DEPENDENCY_CYCLE',
  })
  await assert.rejects(call(owner, 'tasks_update', { ...update, parent_ref: first.ref }), {
    code: 'DEPENDENCY_CYCLE',
  })
  const results = await Promise.allSettled(
    [20, 60].map((progress) => call(owner, 'tasks_update', { ...update, progress })),
  )
  assert.equal(results.filter((x) => x.status === 'fulfilled').length, 1)
  assert.equal(results.find((x) => x.status === 'rejected')?.reason.code, 'VERSION_CONFLICT')
  assert.equal(await env.DB.prepare("SELECT count(*) c FROM outbox WHERE event='tasks_update'").first('c'), 1)
  const comment = { task_ref: first.ref, note: 'Clip uploaded', source: 'clip-1' }
  await call(owner, 'tasks_comment', { ...comment, expected_version: 2 })
  await assert.rejects(call(owner, 'tasks_comment', { ...comment, expected_version: 3 }), {
    code: 'DUPLICATE_SOURCE',
  })
  assert.equal((await call(owner, 'tasks_get', { task_ref: first.ref })).history.length, 3)
})

test('Customer suggestions, private contacts, templates and all-day deadlines work by name.', async () => {
  const { owner, member, other, call, customer } = await workspace()
  await call(owner, 'customers_add_contact', {
    customer_ref: 'Sao Mai',
    name: 'Mai',
    expected_version: 1,
    role: 'Buyer',
  })
  const copy = await call(owner, 'customers_create', { name: 'New client', phone: '+84 900 123 456' })
  assert.equal(copy.duplicates[0].ref, customer.ref)
  assert.equal((await call(owner, 'customers_get', { customer_ref: 'Sao Mai' })).contacts[0].name, 'Mai')
  assert.equal((await call(member, 'customers_find')).items.length, 0)
  assert.equal((await call(other, 'customers_find')).items.length, 0)
  await call(owner, 'projects_create', { name: 'Campaign', team_ref: 'team', template: 'social' })
  assert.equal((await call(owner, 'reports_project', { project_ref: 'Campaign' })).total, 5)
  await call(owner, 'tasks_create', {
    title: 'Artwork',
    project_ref: 'Gala',
    due_date: '2027-01-01',
    collaborator_refs: ['member'],
  })
  assert.equal((await call(member, 'tasks_get', { task_ref: 'Artwork' })).due_date, '2027-01-01')
  await call(member, 'tasks_comment', { task_ref: 'Artwork', expected_version: 1, note: 'Draft ready' })
  await call(owner, 'tasks_create', { title: 'Artwork', project_ref: 'Gala' })
  await assert.rejects(call(owner, 'tasks_get', { task_ref: 'Artwork' }), { code: 'AMBIGUOUS_MATCH' })
})

test('Archived projects can be handed off with permission but require an active team to restore.', async () => {
  const { env, owner, call, project } = await workspace()
  await call(owner, 'projects_archive', { project_ref: project.ref, expected_version: 1 })
  await assert.rejects(validateAssignee(env, owner, project.ref, 'member'), { code: 'NOT_FOUND' })
  assert.equal(await validateAssignee(env, owner, project.ref, 'member', true), 'member')
  await env.DB.exec("UPDATE teams SET archived=1 WHERE id='team'")
  await assert.rejects(validateAssignee(env, owner, project.ref, 'member', true), { code: 'NOT_FOUND' })
  const restore = { project_ref: project.ref, expected_version: 2 }
  await assert.rejects(call(owner, 'projects_restore', restore), { code: 'TEAM_ARCHIVED' })
  await env.DB.exec("UPDATE teams SET archived=0 WHERE id='team'")
  assert.equal((await call(owner, 'projects_restore', restore)).version, 3)
})

test('My day mixes timed and local all-day deadlines across midnight and daylight saving changes.', async () => {
  const { owner, call } = await workspace()
  for (const item of [
    { title: 'Later', due_at: '2027-03-15T04:30:00Z' },
    { title: 'No date' },
    { title: 'New York', due_date: '2027-03-14', timezone: 'America/New_York' },
    { title: 'Evening', due_at: '2027-03-14T17:00:00Z' },
    { title: 'Vietnam', due_date: '2027-03-14' },
    { title: 'Earlier', due_at: '2027-03-14T16:59:00Z' },
    { title: 'Before midnight', due_at: '2027-03-15T03:59:00Z' },
  ])
    await call(owner, 'tasks_create', { project_ref: 'Gala', assignee_ref: 'me', ...item })
  const items = (await call(owner, 'my_day')).items
  assert.deepEqual(
    items.map((i: { title: string }) => i.title),
    ['Earlier', 'Vietnam', 'Evening', 'Before midnight', 'New York', 'Later', 'No date'],
  )
})

test('Pausing a feature hides its records from related work and linked data.', async () => {
  const { owner, env, call, project, customer } = await workspace()
  await call(owner, 'relations_link', {
    from_kind: 'project',
    from_ref: project.ref,
    to_kind: 'customer',
    to_ref: customer.ref,
    expected_version: 1,
  })
  await call(owner, 'tasks_create', { project_ref: project.ref, title: 'Film' })
  await env.DB.exec("INSERT INTO feature_overrides VALUES('first','customers',0),('first','tasks',0)")
  const view = await call(owner, 'projects_get', { project_ref: project.ref })
  assert.equal(view.customer_ref, null)
  assert.equal(view.items.length, 0)
  assert.deepEqual((await call(owner, 'relations_list', { kind: 'project', ref: project.ref })).items, [])
  await assert.rejects(call(owner, 'reports_project', { project_ref: project.ref }), { code: 'FEATURE_DISABLED' })
})
