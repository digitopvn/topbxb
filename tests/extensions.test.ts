import { test } from 'node:test'
import assert from 'node:assert/strict'
import { setup } from './fixtures.js'
import { mcp } from '../src/mcp.js'
import { invoke } from '../src/catalog.js'

test('Modern discovery, skills and resumable events stay within the approved company', async () => {
  const { env, owner, other, member } = await setup()
  async function rpc(method: string, p: Record<string, unknown> = {}, actor = owner) {
    const version = '2026-07-28'
    const request = new Request(env.PUBLIC_URL + '/mcp', {
      method: 'POST',
      headers: {
        'MCP-Protocol-Version': version,
        'Mcp-Method': method,
        Accept: 'application/json, text/event-stream',
        'Content-Type': 'application/json',
        ...(p.name ? { 'Mcp-Name': String(p.name) } : {}),
      },
      body: JSON.stringify({
        id: 1,
        jsonrpc: '2.0',
        method,
        params: {
          ...p,
          _meta: {
            'io.modelcontextprotocol/protocolVersion': version,
            'io.modelcontextprotocol/clientCapabilities': {
              extensions: { 'io.modelcontextprotocol/events': {}, 'io.modelcontextprotocol/skills': {} },
            },
          },
        },
      }),
    })
    const response = await mcp(request, env, actor)
    const data = (await response.json()) as any
    assert.ok(data.result, JSON.stringify(data).slice(0, 360))
    return data.result
  }
  const capability = 'io.modelcontextprotocol/events'
  assert.ok((await rpc('server/discover')).capabilities.extensions[capability])
  assert.equal((await rpc('server/discover', {}, member)).capabilities.extensions[capability], undefined)
  assert.equal((await rpc('skills/list')).skills.length, 1)
  // An invalid argument names its field and the next step, and the catalog still shows the full schema.
  const wrong = await rpc('tools/call', { name: 'tasks_get', arguments: { task: 1 } })
  assert.equal(wrong.isError, true)
  assert.equal(wrong.structuredContent.error.code, 'INVALID_INPUT')
  assert.ok(wrong.structuredContent.error.details.some((d: { field: string }) => d.field === 'task_ref'))
  assert.ok(wrong.structuredContent.error.next_step)
  const listed = (await rpc('tools/list')).tools.find((tool: { name: string }) => tool.name === 'tasks_get')
  assert.ok(listed.inputSchema.required.includes('task_ref'))
  const suggestions = await rpc('tools/call', { name: 'guide_find', arguments: { query: 'báo giá' } })
  assert.equal(suggestions.structuredContent.items[0].key, 'sales')
  const help = async (query: string) =>
    (await rpc('tools/call', { name: 'guide_find', arguments: { query } })).structuredContent.items[0]
  assert.deepEqual((await help('việc bị kẹt')).suggested_read, {
    name: 'reports_render',
    arguments: { view: 'standup' },
  })
  assert.deepEqual((await help('nhắc lại sau 30 phút')).suggested_read, {
    name: 'deliveries_status',
    arguments: { include_task: true },
  })
  for (const [phrase, tool] of [
    ['thiết kế bàn giao file cho dev', 'tasks_handoff'],
    ['coding pull request đang chờ phần thiết kế', 'tasks_handoff'],
    ['account chăm sóc khách và ticket', 'account_followups'],
    ['marketing bài chờ duyệt', 'briefs_queue'],
    ['kế toán công nợ sắp đến hạn', 'finance_due'],
  ]) {
    const { suggested_read } = await help(phrase)
    assert.equal(suggested_read?.name, tool, phrase)
    const output = await rpc('tools/call', suggested_read)
    assert.deepEqual(output.structuredContent.items, [])
  }
  const privatePrompts = await rpc('prompts/list', {}, member)
  assert.doesNotMatch(JSON.stringify(privatePrompts), /open-invoices/)
  assert.match(JSON.stringify(privatePrompts), /design-handoff/)
  const restricted = await rpc('tools/call', { name: 'guide_find', arguments: { query: 'báo giá' } }, member)
  assert.ok(!JSON.stringify(restricted.structuredContent).includes('quotes_create'))
  const { name } = (await rpc('events/list')).events[0]
  const { cursor } = await rpc('events/poll', { name, cursor: null })
  await invoke(env, other, 'teams_create', { name: 'Hidden' })
  await invoke(env, owner, 'teams_create', { name: 'Visible' })
  const result = await rpc('events/poll', { name, cursor })
  assert.equal(result.events.length, 1)
  assert.equal(result.events[0].data.action, 'teams_create')
  assert.equal((await rpc('events/poll', { name, cursor: result.cursor })).events.length, 0)
  assert.equal((await rpc('events/poll', { name, cursor }, other)).truncated, true)
})

test('Negotiated exports run from durable tasks and return a protected download path', async () => {
  const { env, owner } = await setup()
  const { runExports } = await import('../src/export-tasks.js')
  const apiKeyId = crypto.randomUUID()
  await env.DB.prepare('INSERT INTO api_keys VALUES(?,?,?,?,?,?,?,NULL)')
    .bind(
      apiKeyId,
      owner.orgId,
      owner.userId,
      'export-test',
      crypto.randomUUID(),
      JSON.stringify(owner.scopes),
      new Date(Date.now() + 3600000).toISOString(),
    )
    .run()
  async function call(method: string, args: Record<string, unknown>) {
    const version = '2026-07-28'
    const headers = {
      'MCP-Protocol-Version': version,
      'Mcp-Method': method,
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
      ...(args.name || args.taskId ? { 'Mcp-Name': String(args.name || args.taskId) } : {}),
    }
    const params = {
      ...args,
      _meta: {
        'io.modelcontextprotocol/protocolVersion': version,
        'io.modelcontextprotocol/clientCapabilities': { extensions: { 'io.modelcontextprotocol/tasks': {} } },
      },
    }
    const response = await mcp(
      new Request(env.PUBLIC_URL + '/mcp', {
        method: 'POST',
        headers,
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
      }),
      env,
      { ...owner, apiKeyId },
    )
    const json = (await response.json()) as any
    assert.ok(json.result, JSON.stringify(json).slice(0, 280))
    return json.result
  }
  const request = { name: 'exports_create', arguments: { kind: 'tasks', idempotency_key: 'morning' } }
  const task = await call('tools/call', request)
  assert.equal(task.resultType, 'task')
  assert.equal((await call('tools/call', request)).taskId, task.taskId)
  await runExports(env)
  const status = await call('tasks/get', { taskId: task.taskId })
  assert.equal(status.status, 'completed')
  assert.match(status.result.structuredContent.download_path, /^\/v1\/exports\//)
  const again = await call('tools/call', { ...request, arguments: { kind: 'projects' } })
  await call('tasks/cancel', { taskId: again.taskId })
  await runExports(env)
  assert.equal((await call('tasks/get', { taskId: again.taskId })).status, 'cancelled')
})

test('Administrators filter the audit history by entity and nobody else can read it', async () => {
  const { env, owner, member } = await setup()
  await invoke(env, owner, 'teams_create', { name: 'Studio' })
  await invoke(env, owner, 'features_set', { feature: 'payroll', enabled: false })
  const all = await invoke(env, owner, 'activity_list', {})
  const { items } = await invoke(env, owner, 'activity_list', { entity: 'feature' })
  assert.ok(all.items.length > items.length)
  assert.deepEqual(
    items.map((r: { entity: string; member_ref: string }) => [r.entity, r.member_ref]),
    [['feature', 'owner']],
  )
  await assert.rejects(invoke(env, member, 'activity_list', { entity: 'feature' }), { code: 'FORBIDDEN' })
})
