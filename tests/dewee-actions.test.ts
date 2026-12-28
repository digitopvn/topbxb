import assert from 'node:assert/strict'
import test from 'node:test'
import * as DeweeWebchat from 'dewee-webchat'
import { deweeActions } from '../src/ui/dewee-actions.js'
import { available, definition, invoke } from '../src/catalog.js'
import { deweeCore } from '../src/ui/dewee-core.js'
import { dayPlan } from '../src/ui/day-plan.js'
import { webDashboard } from '../src/ui/webmcp-dashboard.js'
import { webReview } from '../src/ui/webmcp-review.js'
import { webTitles } from '../src/ui/webmcp-titles.js'
import { webCatalogTools } from '../src/ui/webmcp-catalog.js'
import { webMCP } from '../src/ui/webmcp.js'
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
  'window',
  deweeCore + webTitles + deweeActions + '\nreturn {dwFind,dwResult,dwDiscovery}',
)({ DeweeWebchat })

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
    ['tạo báo giá 40 triệu', 'quotes_create'],
    ['chấp nhận báo giá cho khách A', 'quotes_decide'],
    ['decline quote Q', 'quotes_decide'],
    ['soạn hợp đồng từ báo giá vừa duyệt', 'contracts_create'],
    ['cập nhật email khách', 'customers_update'],
  ]) {
    const [match] = await search(owner, query)
    assert.equal(match.tool, operation, query)
    assert.equal(match.use, 'topbxb.change')
    assert.ok(!('idempotency_key' in match.input.fields))
  }
  assert.ok(!(await search(member, 'teams_create')).some((m: { tool: string }) => m.tool === 'teams_create'))
  assert.equal((await search(member, 'teams_list'))[0].use, 'topbxb.read')
  assert.equal((await search(owner, 'tra cứu bảng giá'))[0].tool, 'sales_summary')
  const quote = await search(owner, 'lập báo giá')
  assert.ok(quote.some((op: { tool: string }) => op.tool === 'sales_summary'))
  assert.deepEqual(quote[0].input.fields.lines, [{ required: ['product_ref'], fields: { product_ref: 'string', quantity: 'integer' } }])
  assert.ok(!(await search(member, 'báo giá')).some((op: { tool: string }) => op.tool === 'quotes_create'))
})

test('Localized chat labels keep the protocol names and the write approval boundary', async () => {
  const { env, member } = await setup()
  const catalog = (await available(env, member)).map(definition)
  const actions = new Function('tools', 't', deweeActions + `
    const revision=1
    dwToolSet={stamp:revision,tools:Promise.resolve(tools)}
    return dwActions()
  `)
  const labels = []
  for (const vi of [true, false]) {
    const list = await actions(catalog, (vn: string, en: string) => vi ? vn : en)
    const names = new Map<string, string>()
    for (const { name, sensitivity, label } of list) {
      assert.equal(sensitivity, name === 'topbxb.change' ? 'mutate' : 'read')
      assert.ok(label.trim() && !/[._]/.test(label))
      names.set(name, label)
    }
    assert.deepEqual([...names.keys()].sort(), ['topbxb.change', 'topbxb.find_tool', 'topbxb.read'])
    assert.equal(new Set(names.values()).size, names.size)
    labels.push(names)
  }
  for (const [name, label] of labels[0]) assert.notEqual(label, labels[1].get(name))
})

test('Only an explicit review cancellation stops a file request as user_cancelled', async () => {
  const { env, owner } = await setup()
  const download = (await available(env, owner)).map(definition).find(op => op.name === 'files_open')
  const location = new URL(env.PUBLIC_URL)
  const cancelled = { code: 'user_cancelled', outcome: 'cancelled', message: /CANCELLED/ }
  const decisions = [false, true, undefined, false, true, undefined, true]
  const workspace = { content: owner.orgId }
  const reviewed: object[] = []
  const { dwConfirmFile, webCancelled, webPaused, upload } = new Function(
    'me', 't', 'location', 'workspace', 'webConfirm',
    dayPlan + webMCP + webCatalogTools + webDashboard + deweeActions + `
      const revision=1,save={disabled:false},unsaved=()=>false
      const document={querySelector:selector=>selector==='meta[name=workspace]'?workspace:null}
      const enabled=()=>true,canEdit=true,dayQueueRoutes=()=>[],byId=()=>null,csvButton=()=>null
      const upload=webTools({}).find(op=>op.name==='upload_attachment')
      return {dwConfirmFile,webCancelled,webPaused,upload}
    `,
  )(owner, (vi: string) => vi, location, workspace, (_op: object, details: object) => {
    reviewed.push(details)
    return decisions.shift()
  })
  assert.throws(() => dwResult(webCancelled()), cancelled)
  assert.throws(() => dwResult(webPaused()), { name: 'Error', message: /BUSY/ })
  const file = { file_ref: crypto.randomUUID() }
  const destination = { kind: 'task', ref: 'Prepare brief' }
  assert.equal((await dwConfirmFile(download, { ...file, name: 'Untrusted' })).error, 'INVALID_INPUT')
  for (const [op, args] of [[download, file], [upload, destination]]) {
    const declined = await dwConfirmFile(op, args)
    assert.throws(() => dwResult(declined), cancelled)
    assert.equal(await dwConfirmFile(op, args), true)
    assert.equal((await dwConfirmFile(op, args)).error, 'BUSY')
  }
  assert.deepEqual(reviewed, [file, file, file, ...Array(3).fill({ task_ref: destination.ref })])
  const pending = dwConfirmFile(download, file)
  workspace.content = 'another'
  assert.equal((await pending).error, 'WORKSPACE_CHANGED')
  assert.equal(decisions.length, 0)
})

test('Refusals stay distinct from uncertain writes and never expose retry keys', () => {
  assert.throws(() => dwResult({ ok: false, error: 'FORBIDDEN' }), { name: 'Error', message: /FORBIDDEN/ })
  for (const result of [
    { error: 'CHECK_RESULT' },
    { error: 'HANDOFF_INTERRUPTED' },
    { error: 'DELIVERY_UNKNOWN' },
    { error: 'WORKSPACE_CHANGED', outcome: 'unknown' },
    { error: 'CANCELLED', applied: true },
  ]) {
    assert.throws(
      () => dwResult({ ok: false, ...result, idempotency_key: 'private' }),
      (err: Error & { outcome?: string }) =>
        err.outcome === 'unknown' && /Do not repeat/.test(err.message) && !/private|CANCELLED/.test(err.message),
    )
  }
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
