import assert from 'node:assert/strict'
import test from 'node:test'
import { deweeActions } from '../src/ui/dewee-actions.js'
import { available, definition, invoke } from '../src/catalog.js'
import { deweeCore } from '../src/ui/dewee-core.js'
import { webTitles } from '../src/ui/webmcp-titles.js'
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

const { dwFind, dwResult } = new Function(
  deweeCore + webTitles + deweeActions + '\nreturn {dwFind,dwResult}',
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
  const access = new Function(
    'me',
    'teams',
    'projects',
    'tools',
    deweeActions + "\nconst admin=['owner','admin'].includes(me.role);return dwAccess(tools)",
  )
  const lead = { ...member, role: 'lead' as const }
  const leadTools = (await available(env, lead)).map(definition)
  const empty = access(lead, [], [], leadTools)
  assert.equal(empty.can_create_team, false)
  assert.equal(empty.can_create_project, false)
  assert.equal(empty.can_create_task, false)
  assert.ok(empty.next_step)
  const team = await invoke(env, owner, 'teams_create', { name: 'Production' })
  await invoke(env, owner, 'projects_create', { name: 'Concert', team_ref: team.ref })
  const projects = (await invoke(env, owner, 'projects_list', {})).items
  assert.equal(access(lead, [team], projects, leadTools).can_create_task, true)
  assert.equal(access(lead, [], projects, leadTools).can_create_task, false)
  await invoke(env, owner, 'features_set', { feature: 'teams', enabled: false })
  const hidden = access(owner, [], projects, (await available(env, owner)).map(definition))
  assert.equal(hidden.visible_teams, null)
  assert.equal(hidden.can_create_task, true)
})
