import assert from 'node:assert/strict'
import test from 'node:test'
import { deweeActions } from '../src/ui/dewee-actions.js'
import { available, definition, invoke } from '../src/catalog.js'
import { deweeCore } from '../src/ui/dewee-core.js'
import { webReview } from '../src/ui/webmcp-review.js'
import { webTitles } from '../src/ui/webmcp-titles.js'
import { browserWorkAccess } from '../src/work/browser-access.js'
import { setup } from './fixtures.js'

const { dwShrink, dwShape } = new Function(`${deweeActions}; return {dwShrink,dwShape}`)()

test('Chat action results stay small enough to reach the agent', () => {
  const items = Array.from({ length: 50 }, (_, n) => ({
    ref: 'r' + n,
    title: 'Chuẩn bị tiệc '.repeat(8),
  }))
  const result = dwShrink({ ok: true, data: { items, next_cursor: 'c' } })
  assert.ok(JSON.stringify(result).length <= 3500)
  assert.ok(result.data.items.length > 1)
  assert.equal(result.data.of, 50)
  assert.equal(result.data.next_cursor, undefined)
  assert.ok(JSON.stringify(dwShrink({ ok: true, data: { note: '"'.repeat(9000) } })).length <= 4000)
  assert.deepEqual(dwShrink({ ok: true }), { ok: true })
  assert.deepEqual(
    dwShape({
      properties: {
        status: { type: 'string', enum: ['a', 'b'] },
        idempotency_key: {},
      },
    }).fields,
    { status: 'a|b' },
  )
})

const { dwFind, dwResult, dwDiscovery } = new Function(
  deweeCore + webTitles + deweeActions + '\nreturn {dwFind,dwResult,dwDiscovery}',
)()

test('Dewee discovers authorized operations by Vietnamese title, accentless phrase and exact tool name', async () => {
  const { env, owner, member } = await setup()
  const search = async (person: typeof member, query: string) => {
    const tools = (await available(env, person)).map(definition).map((op) => ({
      ...op,
      annotations: { readOnlyHint: !op.write },
    }))
    return dwFind(tools, query)
  }
  for (const [query, operation] of [
    ['tạo dự án', 'projects_create'],
    ['tao cong viec', 'tasks_create'],
    ['tạo nhóm', 'teams_create'],
    ['tasks_create', 'tasks_create'],
    ['create project', 'projects_create'],
  ]) {
    const [match] = await search(owner, query)
    assert.equal(match.tool, operation, query)
    assert.equal(match.use, 'topbxb.change')
    assert.ok(!('idempotency_key' in match.input.fields))
  }
  assert.ok(!(await search(member, 'teams_create')).some((m: { tool: string }) => m.tool === 'teams_create'))
  assert.equal((await search(member, 'teams_list'))[0].use, 'topbxb.read')
})

test('Refusals and uncertain outcomes reach the widget as failures without exposing retry keys', () => {
  assert.throws(() => dwResult({ ok: false, error: 'CANCELLED', message: 'Not saved' }), /CANCELLED/)
  assert.throws(
    () =>
      dwResult({
        ok: false,
        error: 'CHECK_RESULT',
        idempotency_key: 'private',
      }),
    (err: Error) => /Do not repeat/.test(err.message) && !err.message.includes('private'),
  )
  assert.deepEqual(dwResult({ ok: true, data: { version: 2 } }), {
    ok: true,
    data: { version: 2 },
  })
})

test('A lead needs their own team to start work and an idempotent retry never duplicates a task', async () => {
  const { env, owner, member, other } = await setup()
  await env.DB.prepare("UPDATE memberships SET role='lead' WHERE org_id=? AND user_id=?")
    .bind(member.orgId, member.userId)
    .run()
  const lead = { ...member, role: 'lead' as const }
  const team = await invoke(env, owner, 'teams_create', { name: 'Production' })
  const project = {
    name: 'Rehearsal',
    team_ref: team.ref,
    idempotency_key: 'project',
  }
  await assert.rejects(invoke(env, lead, 'teams_create', { name: 'Private' }), {
    code: 'FORBIDDEN',
  })
  await assert.rejects(invoke(env, lead, 'projects_create', project), {
    code: 'NOT_FOUND',
  })
  await invoke(env, owner, 'teams_set_member', {
    team_ref: team.ref,
    member_ref: lead.userId,
  })
  const saved = await invoke(env, lead, 'projects_create', project)
  assert.equal((await invoke(env, lead, 'projects_create', project)).ref, saved.ref)
  const task = {
    title: 'Check sound',
    project_ref: saved.ref,
    idempotency_key: 'task',
  }
  const first = await invoke(env, lead, 'tasks_create', task)
  assert.equal((await invoke(env, lead, 'tasks_create', task)).ref, first.ref)
  assert.equal((await invoke(env, lead, 'tasks_find', {})).items.length, 1)
  await assert.rejects(invoke(env, other, 'tasks_create', task), {
    code: 'NOT_FOUND',
  })
})

test('Chat reports role limits separately from session scopes and hidden team lists', async () => {
  const { env, owner, member } = await setup()
  const lead = { ...member, role: 'lead' as const }
  await env.DB.prepare("UPDATE memberships SET role='lead' WHERE org_id=? AND user_id=?")
    .bind(lead.orgId, lead.userId)
    .run()
  const leadTools = await available(env, lead)
  const live = async () =>
    browserWorkAccess(env, lead, leadTools, (await invoke(env, lead, 'whoami', {})).can_start_first_project)
  const empty = await live()
  assert.equal(empty.can_start_first_project, true)
  const tools = leadTools.map(definition).map((op) => ({ ...op, annotations: { readOnlyHint: !op.write } }))
  for (const phrase of [
    'tạo task',
    'tạo dự án và công việc',
    'projects_create',
    'whoami teams_list tasks_create',
  ]) {
    const result = dwDiscovery(tools, phrase, empty)
    assert.equal(result.items[0].tool, 'projects_start')
    assert.ok(result.items[0].input.fields.first_task)
    assert.ok(!result.items.some((entry: { tool: string }) => entry.tool === 'teams_create'))
  }
  assert.equal(empty.can_create_team, false)
  assert.equal(empty.can_create_project, false)
  assert.equal(empty.can_create_task, false)
  assert.ok(empty.next_step)
  await invoke(env, owner, 'features_set', { feature: 'tasks', enabled: false })
  const paused = await browserWorkAccess(env, lead, await available(env, lead), true)
  assert.equal(paused.can_include_first_task, false)
  assert.equal(paused.can_start_first_project, true)
  const item = dwDiscovery(tools, 'tạo việc', paused).items[0]
  assert.equal(item.tool, 'projects_start')
  assert.ok(!('first_task' in item.input.fields) && !('template' in item.input.fields))
  await invoke(env, owner, 'features_set', { feature: 'tasks', enabled: true })
  const team = await invoke(env, owner, 'teams_create', { name: 'Production' })
  await invoke(env, owner, 'projects_create', { name: 'Concert', team_ref: team.ref })
  assert.equal((await live()).can_create_task, false)
  await invoke(env, owner, 'teams_set_member', { team_ref: team.ref, member_ref: lead.userId })
  assert.equal((await live()).can_create_task, true)
  assert.equal((await live()).can_start_first_project, false)
  await invoke(env, owner, 'features_set', { feature: 'teams', enabled: false })
  const hidden = await browserWorkAccess(env, owner, await available(env, owner), false)
  assert.equal(hidden.visible_teams, null)
  assert.equal(hidden.can_create_task, true)
})

test('One discovery returns live access and both creation schemas for a combined request', async () => {
  const { env, owner, member } = await setup()
  for (const actor of [owner, member]) {
    const entries = await available(env, actor)
    const access = await browserWorkAccess(env, actor, entries, false)
    const tools = entries.map(definition).map((op) => ({ ...op, annotations: { readOnlyHint: !op.write } }))
    for (const query of [
      'tạo dự án và task',
      'tạo công việc và dự án',
      'create project and task',
      'whoami access permissions teams_list projects_create tasks_create',
    ]) {
      const result = dwDiscovery(tools, query, access)
      assert.equal(result.access.role, actor.role)
      assert.ok(JSON.stringify(result).length <= 2750)
      for (const expected of ['tasks_create', 'projects_create']) {
        const item = result.items.find((t: { tool: string }) => t.tool === expected)
        if (actor.role === 'owner') {
          assert.equal(item?.use, 'topbxb.change', query)
          assert.ok(item.input.required.includes(expected === 'tasks_create' ? 'project_ref' : 'team_ref'))
        } else assert.equal(item, undefined)
      }
    }
    assert.throws(() => dwDiscovery(tools, 'tạo dự án', null), /Refresh/)
  }
})

test('Task reviews localize the signed-in assignee and status without rewriting names or other operations', () => {
  const label = new Function('me', 'statuses', 't', webReview + ';return webTaskLabel')(
    { member_ref: 'own-ref', name: 'Anh' }, { todo: 'Chưa bắt đầu' }, (vi: string) => vi,
  )
  for (const self of ['me', 'TÔI', 'own-ref']) {
    assert.equal(label('tasks_create', 'assignee_ref', self), 'Bạn (Anh)')
  }
  assert.equal(label('tasks_update', 'status', 'todo'), 'Chưa bắt đầu')
  assert.equal(label('tasks_create', 'progress', 0), '0%')
  assert.equal(label('tasks_update', 'progress', 75), '75%')
  assert.equal(label('tasks_assign', 'assignee_ref', 'other-ref'), undefined)
  assert.equal(label('tasks_create', 'title', 'me'), undefined)
  assert.equal(label('tasks_create', 'status', 'constructor'), undefined)
  assert.equal(label('deals_move', 'status', 'todo'), undefined)
})
