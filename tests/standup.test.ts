import assert from 'node:assert/strict'
import test from 'node:test'
import { invoke } from '../src/catalog.js'
import type { Actor } from '../src/shared.js'
import { setup } from './fixtures.js'

async function workspace() {
  const { env, owner, member, other } = await setup()
  const run = (op: string, args: object) => invoke(env, owner, op, args)
  const team = await run('teams_create', { name: 'Production' })
  await env.DB.exec(`INSERT INTO users(id,name,email) VALUES('lead','An','lead@example.com');
    INSERT INTO memberships(org_id,user_id,role) VALUES('first','lead','lead')`)
  const lead: Actor = {
    ...owner,
    userId: 'lead',
    email: 'lead@example.com',
    role: 'lead',
    scopes: ['work:read'],
  }
  for (const member_ref of ['member', 'lead'])
    await run('teams_set_member', { team_ref: team.ref, member_ref })
  for (const name of ['Gala', 'Social']) await run('projects_create', { team_ref: team.ref, name })
  const create = (title: string, args: object = {}) =>
    run('tasks_create', { title, project_ref: 'Gala', assignee_ref: 'me', ...args })
  const report = (actor: Actor, args: object = {}) =>
    invoke(env, actor, 'reports_render', { view: 'standup', ...args })
  return { run, create, report, lead, owner, member, other }
}

const refs = (rows: { ref: string }[]) => rows.map((item) => item.ref)

test('A lead sees late blockers before pagination, with project names and progress over all visible leaves', async () => {
  const { run, create, report, lead } = await workspace()
  const parent = await create('Production plan', { status: 'done' })
  for (let i = 0; i < 20; i++)
    await create('Set up ' + i, { status: 'done', due_date: '2000-01-01', parent_ref: parent.ref })
  await create('Removed', { status: 'cancelled' })
  const blocked = await create('Approval', {
    status: 'blocked',
    blocker: 'Waiting for venue',
    progress: 80,
    due_at: '2100-01-01T01:30:00.000Z',
    assignee_ref: 'member',
  })
  const overdue = await create('Approval', { project_ref: 'Social', due_date: '2001-01-01' })
  const unassigned = await create('Stage lights', { assignee_ref: null })
  const ordinary = await create('Soundcheck', { due_date: '2100-01-01' })
  const legacy = await run('reports_render', {})
  assert.equal(legacy.items.length, 20)
  assert.ok(legacy.items.every((r: { status: string }) => r.status === 'done'))
  assert.equal(legacy.items[0].waiting_on, undefined)
  const args = { team_ref: 'Production', limit: 2 }
  const first = await report(lead, args)
  assert.deepEqual([first.open_total, first.total, first.done, first.progress], [4, 24, 20, 83])
  assert.deepEqual([first.blocked, first.overdue, first.unassigned], [1, 1, 1])
  assert.deepEqual(refs(first.items), [blocked.ref, overdue.ref])
  assert.match(first.text, /Gala.*Approval.*member.*80%.*Waiting for venue.*08:30/)
  assert.match(first.text, /Social.*Approval.*owner.*Quá hạn/)
  assert.ok(first.items.every((r: { next_step: string }) => r.next_step && first.text.includes(r.next_step)))
  assert.equal(first.next_cursor, overdue.ref)
  const next = await report(lead, { ...args, cursor: first.next_cursor })
  assert.deepEqual(refs(next.items), [unassigned.ref, ordinary.ref])
  assert.equal(next.summary, first.summary)
  assert.equal(next.next_cursor, null)
  await assert.rejects(report(lead, { ...args, cursor: parent.ref }), { code: 'INVALID_CURSOR' })
})

test('Standup distinguishes unfinished parent tasks from completed steps in both languages', async () => {
  const { run, create, report, lead } = await workspace()
  const due_date = '2100-06-17'
  const parent = await create('Gala setup', {
    status: 'in_progress',
    due_date,
    timezone: 'America/Los_Angeles',
  })
  const child = await create('Arrange tables', { parent_ref: parent.ref })
  const ordinary = await create('Confirm speakers')
  await run('tasks_update', { task_ref: child.ref, expected_version: child.version, status: 'done' })

  for (const locale of ['vi', 'en'] as const) {
    const result = await report({ ...lead, locale })
    assert.deepEqual([result.open_total, result.done, result.total, result.progress], [2, 1, 2, 50])
    assert.deepEqual(new Set(refs(result.items)), new Set([parent.ref, ordinary.ref]))
    assert.match(result.summary, locale === 'vi' ? /việc chính/i : /parent/i)
    assert.match(result.summary, /1\/2/)
    const item = result.items.find((row: { ref: string }) => row.ref === parent.ref)
    assert.deepEqual(
      [item.status, item.progress, item.due_date, item.due_at],
      ['in_progress', 100, due_date, null],
    )
    assert.match(item.next_step, locale === 'vi' ? /chốt|hoàn tất/i : /review|close/i)
    const line = result.text.split('\n').find((line: string) => line.includes(parent.title))
    assert.ok(line?.includes(item.next_step))
    assert.match(line, locale === 'vi' ? /17\/6\/2100/ : /17 Jun 2100/)
    assert.ok(!line.includes(due_date))
  }
  const after = await run('tasks_get', { task_ref: parent.ref })
  assert.deepEqual([after.status, after.version], ['in_progress', parent.version])
})

test('Only visible open dependencies affect priority, text and counts, even with a member filter', async () => {
  const { run, create, report, owner, member, other } = await workspace()
  const shared = { collaborator_refs: ['member'] }
  const source = await create('Draft', shared)
  const privateSource = await create('Internal quotes')
  const closed = await create('Brief', { ...shared, status: 'done' })
  const cancelled = await create('Unused', { ...shared, status: 'cancelled' })
  const archived = await create('Old draft', shared)
  const target = await create('Schedule post', {
    assignee_ref: 'member',
    depends_on: [source.ref, privateSource.ref, closed.ref, cancelled.ref, archived.ref],
  })
  await run('tasks_archive', { task_ref: archived.ref, expected_version: 1 })
  const successor = await create('Publish', { ...shared, depends_on: [target.ref] })
  const privateSuccessor = await create('Revenue forecast', { depends_on: [target.ref] })
  const ordinary = await create('Review', { assignee_ref: 'member', due_date: '2100-01-01' })
  const args = { member_ref: 'member', project_ref: 'Gala' }
  const self = { ...member, locale: 'en' as const }
  const mine = await report(self, args)
  assert.deepEqual([mine.open_total, mine.waiting, mine.blocking], [2, 1, 1])
  assert.deepEqual(refs(mine.items), [target.ref, ordinary.ref])
  assert.deepEqual(refs(mine.items[0].waiting_on), [source.ref])
  assert.deepEqual(refs(mine.items[0].blocking), [successor.ref])
  assert.match(mine.text, /Waiting on.*Draft.*owner.*Holding up.*Publish/)
  for (const hidden of [privateSource, privateSuccessor, closed, cancelled, archived]) {
    assert.ok(!JSON.stringify(mine).includes(hidden.ref))
    assert.ok(!JSON.stringify(mine).includes(hidden.title))
  }
  const manager = await report(owner, args)
  assert.equal(manager.items[0].waiting_on.length, 2)
  assert.equal(manager.items[0].blocking.length, 2)
  const hide = (ref: string) =>
    run('access_grant', {
      kind: 'task',
      ref,
      subject_type: 'user',
      subject_ref: 'member',
      effect: 'deny',
      expected_version: 1,
    })
  await hide(successor.ref)
  const waiting = await report(self, args)
  assert.deepEqual([waiting.waiting, waiting.blocking, waiting.items[0].ref], [1, 0, target.ref])
  await hide(source.ref)
  const after = await report(self, args)
  assert.deepEqual([after.waiting, after.blocking], [0, 0])
  assert.deepEqual(refs(after.items), [ordinary.ref, target.ref])
  assert.deepEqual([after.items[1].waiting_on, after.items[1].blocking], [[], []])
  assert.equal((await report(other)).open_total, 0)
  await assert.rejects(report(member, { member_ref: 'owner' }), { code: 'FORBIDDEN' })
  await assert.rejects(report({ ...owner, scopes: ['work:write'] }), { code: 'FORBIDDEN' })
  await run('features_set', { feature: 'tasks', enabled: false })
  await assert.rejects(report(owner), { code: 'FEATURE_DISABLED' })
})

test('A task denial or a team move invalidates the assignment, without counting a closed assignment', async () => {
  const { run, create, report, lead } = await workspace()
  const input = { assignee_ref: 'member' }
  const task = await create('Rehearsal', input)
  await create('Completed', { ...input, status: 'done' })
  const other = await create('Filming', { ...input, due_date: '2100-01-01' })
  assert.equal((await report(lead)).needs_reassignment, 0)
  await run('access_grant', {
    kind: 'task',
    ref: task.ref,
    subject_type: 'user',
    subject_ref: 'member',
    effect: 'deny',
    expected_version: 1,
  })
  const denied = await report(lead)
  assert.deepEqual([denied.needs_reassignment, denied.unassigned], [1, 0])
  assert.deepEqual(refs(denied.items), [task.ref, other.ref])
  assert.match(denied.items[0].owner_label, /cần giao lại/)
  await run('teams_set_member', { team_ref: 'Production', member_ref: 'member', enabled: false })
  const moved = await report(lead)
  assert.deepEqual([moved.open_total, moved.needs_reassignment, moved.unassigned], [2, 2, 0])
})
