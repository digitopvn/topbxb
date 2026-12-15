import assert from 'node:assert/strict'
import test from 'node:test'
import { invoke } from '../src/catalog.js'
import { AppError, type Actor } from '../src/shared.js'
import { setup } from './fixtures.js'

async function workspace() {
  const { env, owner, member, other } = await setup()
  const lead: Actor = { ...member, role: 'lead', userId: 'lead', email: 'lead@example.com' }
  await env.DB.exec(`
    INSERT INTO users(id,name,email) VALUES('lead','Trâm','lead@example.com');
    INSERT INTO memberships(org_id,user_id,role) VALUES('first','lead','lead');
    UPDATE users SET name='Dũng' WHERE id='member';
  `)
  const call = (a: Actor, op: string, input: object) => invoke(env, a, op, input)
  const team = await call(owner, 'teams_create', { name: 'Studio' })
  for (const person of [member, lead])
    await call(owner, 'teams_set_member', { team_ref: team.ref, member_ref: person.userId })
  const project = await call(lead, 'projects_create', { name: 'Gala', team_ref: team.ref })
  const create = (args: object = {}) =>
    call(lead, 'tasks_create', { title: 'Duyệt ảnh', project_ref: project.ref, ...args })
  return { call, env, create, owner, lead, member, other, team, project }
}

test('A blocker without status pauses work, survives in history and can be cleared without losing progress', async () => {
  const { member, lead, create, call, env } = await workspace()
  const { ref: task_ref } = await create({ assignee_ref: member.userId })
  const update = (expected_version: number, args: object) =>
    call(member, 'tasks_update', { task_ref, expected_version, ...args })
  const blocked = await update(1, { progress: 80, blocker: 'Chờ duyệt', note: 'Đã gửi ảnh' })
  assert.deepEqual([blocked.status, blocked.progress, blocked.blocker], ['blocked', 80, 'Chờ duyệt'])
  const resumed = await update(2, { blocker: null })
  assert.deepEqual([resumed.status, resumed.progress, resumed.blocker], ['in_progress', 80, null])
  await update(3, { blocker: 'Chờ hãng' })
  const reopened = await call(member, 'tasks_reopen', { task_ref, expected_version: 4 })
  assert.deepEqual([reopened.status, reopened.progress, reopened.blocker], ['in_progress', 80, null])
  const task = await call(lead, 'tasks_get', { task_ref })
  assert.equal(task.history[1].note, 'Chờ hãng')
  assert.match(task.history[3].note, /Chờ duyệt/)
  assert.match(task.history[3].note, /Đã gửi ảnh/)
  assert.deepEqual([task.can_update, task.can_manage], [true, true])
  await env.DB.prepare("UPDATE tasks SET status='blocked',blocker=NULL WHERE id=?").bind(task_ref).run()
  await call(member, 'tasks_comment', { task_ref, expected_version: 5, note: 'Xem lại' })
  assert.equal((await update(6, { blocker: null })).progress, 80)
})

test('Conflicting states and stale progress never overwrite another person’s completion or cancellation', async () => {
  const { member, lead, create, call } = await workspace()
  const { ref: task_ref } = await create({ assignee_ref: member.userId })
  const update = (expected_version: number, args: object) =>
    call(member, 'tasks_update', { task_ref, expected_version, ...args })
  for (const fields of [
    { status: 'done', progress: 80 },
    { status: 'todo', progress: 80 },
    { status: 'in_progress', progress: 100 },
    { status: 'blocked', blocker: null, note: 'Đang xử lý' },
    { status: 'done', blocker: 'Chờ duyệt' },
    { progress: 100, blocker: 'Chờ duyệt' },
  ])
    await assert.rejects(update(1, fields), { code: 'INVALID_INPUT' })
  await call(lead, 'tasks_complete', { task_ref, expected_version: 1 })
  await assert.rejects(update(1, { progress: 80 }), { code: 'VERSION_CONFLICT' })
  await assert.rejects(update(2, { progress: 80 }), { code: 'INVALID_INPUT' })
  await assert.rejects(update(2, { blocker: 'Chờ duyệt' }), { code: 'INVALID_INPUT' })
  const reopened = await call(member, 'tasks_reopen', { task_ref, expected_version: 2 })
  assert.equal(reopened.progress, 0)
  await update(3, { progress: 65 })
  await call(lead, 'tasks_update', { task_ref, expected_version: 4, status: 'cancelled' })
  await assert.rejects(update(5, { progress: 100 }), { code: 'INVALID_INPUT' })
  const cancelled = await call(member, 'tasks_get', { task_ref })
  assert.deepEqual([cancelled.status, cancelled.progress, cancelled.history.length], ['cancelled', 65, 5])
})

test('A visible read-only duplicate requires a choice, while denied tasks and private fields stay hidden', async () => {
  const { owner, lead, member, other, team, call, create } = await workspace()
  const writable = await create({ assignee_ref: member.userId, due_date: '2027-01-02' })
  await create({ assignee_ref: 'me', description: 'private' })
  const campaign = await call(lead, 'projects_create', { name: 'Tết', team_ref: team.ref })
  const shared = await create({ project_ref: campaign.ref, assignee_ref: 'me', description: 'private' })
  await call(owner, 'access_grant', {
    kind: 'task',
    ref: shared.ref,
    subject_type: 'user',
    subject_ref: member.userId,
    expected_version: 1,
  })
  const edit = { task_ref: 'Duyệt ảnh', expected_version: 1, progress: 40 }
  await assert.rejects(call(member, 'tasks_update', edit), (err: AppError) => {
    assert.equal(err.code, 'AMBIGUOUS_MATCH')
    const { choices } = err.details as { choices: Record<string, unknown>[] }
    assert.equal(choices.length, 2)
    assert.doesNotMatch(JSON.stringify(choices), /private/)
    const first = choices.find((item) => item.ref === writable.ref)
    assert.deepEqual(
      [first?.project_name, first?.assignee_name, first?.due_date, first?.status],
      ['Gala', 'Dũng', '2027-01-02', 'todo'],
    )
    assert.equal(choices.find((item) => item.ref === shared.ref)?.project_name, 'Tết')
    return true
  })
  await assert.rejects(call(member, 'tasks_update', { ...edit, task_ref: shared.ref, expected_version: 2 }), {
    code: 'NOT_FOUND',
  })
  await assert.rejects(call(other, 'tasks_update', edit), { code: 'NOT_FOUND' })
  await assert.rejects(
    call({ ...member, scopes: ['work:write'] }, 'tasks_update', edit),
    (err: AppError) => err.code === 'AMBIGUOUS_MATCH' && !err.details,
  )
  const readOnly = { ...member, scopes: ['work:read'] }
  await assert.rejects(call(readOnly, 'tasks_update', edit), { code: 'FORBIDDEN' })
  const detail = await call(readOnly, 'tasks_get', { task_ref: writable.ref })
  assert.deepEqual([detail.can_update, detail.can_manage, detail.version], [false, false, 1])
  assert.equal((await call(member, 'tasks_update', { ...edit, task_ref: writable.ref })).version, 2)
})

test('A project member cannot receive a task or collaborator role through a direct or team denial', async () => {
  const { owner, lead, member, create, call } = await workspace()
  const group = await call(owner, 'teams_create', { name: 'Freelancers' })
  await call(owner, 'teams_set_member', { team_ref: group.ref, member_ref: member.userId })
  for (const [subject_type, subject_ref] of [
    ['user', member.userId],
    ['team', group.ref],
  ]) {
    const { ref: task_ref } = await create()
    await call(owner, 'access_grant', {
      kind: 'task',
      ref: task_ref,
      subject_type,
      subject_ref,
      effect: 'deny',
      expected_version: 1,
    })
    const edit = { task_ref, expected_version: 2 }
    await assert.rejects(call(lead, 'tasks_assign', { ...edit, assignee_ref: member.userId }), {
      code: 'FORBIDDEN',
    })
    await assert.rejects(call(lead, 'tasks_update', { ...edit, collaborator_refs: [member.userId] }), {
      code: 'FORBIDDEN',
    })
    const current = await call(lead, 'tasks_get', { task_ref })
    assert.deepEqual([current.assignee_ref, current.collaborators, current.version], [null, [], 2])
  }
})

test('Vietnamese names resolve without accents, ambiguous colleagues require a choice and revocation at commit rolls back', async () => {
  const { env, lead, member, create, call } = await workspace()
  const { ref: task_ref } = await create({ assignee_ref: 'Dung' })
  const edit = { task_ref, expected_version: 1 }
  assert.equal((await call(member, 'tasks_get', { task_ref })).assignee_name, 'Dũng')
  await env.DB.exec(`
    INSERT INTO users(id,name,email) VALUES('dung2','Dừng','dung2@example.com');
    INSERT INTO memberships(org_id,user_id,role) VALUES('first','dung2','member');
    CREATE TRIGGER revoke_before_assignment AFTER INSERT ON commands WHEN NEW.action='tasks_assign'
    BEGIN DELETE FROM team_members WHERE org_id='first' AND user_id='member'; END;
  `)
  await assert.rejects(call(lead, 'tasks_assign', { ...edit, assignee_ref: 'Dung' }), {
    code: 'AMBIGUOUS_MATCH',
  })
  await assert.rejects(
    call(lead, 'tasks_assign', { ...edit, assignee_ref: member.userId, idempotency_key: 'race' }),
    { code: 'VERSION_CONFLICT' },
  )
  const current = await call(member, 'tasks_get', { task_ref })
  assert.equal(current.version, 1)
  assert.equal(
    await env.DB.prepare("SELECT count(*) n FROM commands WHERE action='tasks_assign'").first('n'),
    0,
  )
})
