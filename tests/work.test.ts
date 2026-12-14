import assert from 'node:assert/strict'
import test from 'node:test'
import type { Actor } from '../src/shared.js'
import { workTools } from '../src/work/index.js'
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
  assert.equal((await call(owner, 'relations_list', { kind: 'customer', ref: customer.ref })).items[0].ref, project.ref)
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
  await assert.rejects(call(owner, 'tasks_update', { ...update, parent_ref: first.ref }), { code: 'DEPENDENCY_CYCLE' })
  const results = await Promise.allSettled(
    [20, 60].map((progress) => call(owner, 'tasks_update', { ...update, progress })),
  )
  assert.equal(results.filter((x) => x.status === 'fulfilled').length, 1)
  assert.equal(results.find((x) => x.status === 'rejected')?.reason.code, 'VERSION_CONFLICT')
  assert.equal(await env.DB.prepare("SELECT count(*) c FROM outbox WHERE event='tasks_update'").first('c'), 1)
  const comment = { task_ref: first.ref, note: 'Clip uploaded', source: 'clip-1' }
  await call(owner, 'tasks_comment', { ...comment, expected_version: 2 })
  await assert.rejects(call(owner, 'tasks_comment', { ...comment, expected_version: 3 }), { code: 'DUPLICATE_SOURCE' })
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
