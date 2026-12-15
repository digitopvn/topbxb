import { test } from 'node:test'
import assert from 'node:assert/strict'
import { app } from '../src/app.js'
import { invoke } from '../src/catalog.js'
import { visibleWorkRevision } from '../src/work/access.js'
import { setup } from './fixtures.js'
import { digest, type Actor, type Env } from '../src/shared.js'

async function client(env: Env, a: Actor, audience = 'v1') {
  const token = 'bxb_' + (await digest(crypto.randomUUID()))
  await env.DB.prepare('INSERT INTO api_keys VALUES(?,?,?,?,?,?,?,NULL)')
    .bind(
      crypto.randomUUID(),
      a.orgId,
      a.userId,
      'integration',
      await digest(audience + ':' + token),
      JSON.stringify(a.scopes),
      new Date(Date.now() + 360000).toISOString(),
    )
    .run()
  return async (path: string, body?: unknown) => {
    const res = await app.request(
      env.PUBLIC_URL + path,
      {
        method: body ? 'POST' : 'GET',
        headers: {
          Authorization: 'Bearer ' + token,
          Accept: 'application/json, text/event-stream',
          'Content-Type': 'application/json',
        },
        body: body ? JSON.stringify(body) : undefined,
      },
      env,
    )
    const text = await res.text()
    return {
      status: res.status,
      body: JSON.parse(
        text.startsWith('event:') || text.startsWith('data:') ? text.split('data: ')[1] : text,
      ),
    }
  }
}
test('MCP advertises OAuth on the first native POST and rejects foreign browser origins', async () => {
  const { env } = await setup()
  const origin = env.PUBLIC_URL
  env.PUBLIC_URL = origin + '/'
  const post = (path: string, headers: Record<string, string> = {}) =>
    app.request(
      origin + path,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json, text/event-stream',
          ...headers,
        },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} }),
      },
      env,
    )
  const response = await post('/mcp')
  assert.equal(response.status, 401)
  assert.equal(
    response.headers.get('www-authenticate'),
    `Bearer resource_metadata="${origin}/.well-known/oauth-protected-resource/mcp"`,
  )
  assert.equal((await post('/mcp', { origin: 'https://other.example.org' })).status, 403)
  assert.equal((await post('/v1/tools/teams_create')).status, 403)
})

test('One scope, tenant and idempotency claim per operation', async () => {
  const { env, owner, member, other } = await setup()
  const admin = await client(env, owner),
    peer = await client(env, member),
    otherOrg = await client(env, other)
  assert.equal((await admin('/mcp', {})).status, 401)
  const action = '/v1/tools/teams_create',
    args = { name: 'Video', idempotency_key: 'msg' }
  assert.equal((await peer(action, args)).status, 403)
  assert.equal((await admin(action, args)).status, 200)
  assert.equal((await admin(action, args)).body.data.replayed, true)
  assert.equal((await admin(action, { ...args, name: 'Other' })).status, 409)
  assert.equal((await otherOrg('/v1/tools/teams_list', {})).body.data.items.length, 0)
  assert.equal((await admin('/v1/tools/features_set', { feature: 'teams', enabled: false })).status, 200)
  assert.equal((await admin(action, args)).status, 403)
  assert.equal((await otherOrg(action, args)).status, 200)
  assert.equal((await admin('/v1/tools/members_deactivate', { member_ref: member.userId })).status, 200)
  assert.equal((await peer('/v1/tools')).status, 401)
})
test('HTTP MCP handshake, discovery, live calls and application resource', async () => {
  const { env, owner } = await setup()
  const auth = await client(env, owner, 'mcp')
  assert.equal((await auth('/v1/tools')).status, 401)
  const rpc = async (method: string, params: unknown = {}) => {
    const r = await auth('/mcp', { jsonrpc: '2.0', id: 1, method, params })
    assert.equal(r.status, 200, JSON.stringify(r.body))
    assert.ok(r.body.result, JSON.stringify(r.body).slice(0, 230))
    return r.body.result
  }
  const handshake = await rpc('initialize', {
    protocolVersion: '2025-11-25',
    capabilities: {},
    clientInfo: { name: 'smoke', version: '1' },
  })
  assert.equal(handshake.serverInfo.name, 'topbxb')
  const tools = await rpc('tools/list')
  assert.ok(tools.tools.some((t: any) => t.name === 'my_day'))
  const response = await rpc('tools/call', { name: 'whoami', arguments: {} })
  assert.equal(response.structuredContent.organization, owner.orgId)
  assert.match(
    (await rpc('resources/read', { uri: 'ui://topbxb/brief.html' })).contents[0].text,
    /ui\/initialize/,
  )
})

test('An interrupted CSV response can be recovered from the same command key', async () => {
  const { env, owner } = await setup()
  const admin = await client(env, owner)
  const args = { kind: 'customers', idempotency_key: 'download' }
  const send = async () => (await admin('/v1/tools/exports_create', args)).body.data
  const first = await send()
  assert.match(first.download_path, /^\/v1\/exports\//)
  const retry = await send()
  assert.equal(retry.replayed, true)
  assert.equal(retry.download_path, first.download_path)
  assert.equal(retry.job_ref, first.job_ref)
})

function browserSignIn(env: Env) {
  const base = env.PUBLIC_URL
  let otp = ''
  env.EMAIL_TRANSPORT = async (_, __, text) => {
    otp = text.match(/\d{6}/)?.[0] ?? ''
  }
  return async ({ email }: Actor) => {
    const post = (values: Record<string, string>) =>
      app.request(
        base + '/login',
        {
          method: 'POST',
          headers: { origin: base },
          body: new URLSearchParams(values),
        },
        env,
      )
    assert.equal((await post({ email })).status, 200)
    const signed = await post({ email, otp })
    const cookie = signed.headers
      .getSetCookie()
      .map((s) => s.split(';')[0])
      .join('; ')
    const settings = await app.request(base + '/organizations', { headers: { cookie } }, env)
    assert.equal(settings.status, 303)
    return cookie
  }
}

async function workspaceMarker(env: Env, cookie: string) {
  const page = await app.request(env.PUBLIC_URL + '/app', { headers: { cookie } }, env)
  assert.equal(page.status, 200)
  assert.equal(page.headers.get('x-frame-options'), 'DENY')
  const workspace = (await page.text()).match(/<meta name="workspace" content="([^"]+)"/)?.[1]
  assert.ok(workspace)
  return workspace
}

test('Dashboard tools reject an old tab after a different user or organization signs in', async () => {
  const { env, owner, member, other } = await setup()
  const base = env.PUBLIC_URL
  const session = browserSignIn(env)
  const original = await session(owner)
  const workspace = await workspaceMarker(env, original)
  const read = (cookie: string) =>
    app.request(
      base + '/v1/tools/my_day',
      {
        method: 'POST',
        headers: { cookie, origin: base, 'content-type': 'application/json', 'x-workspace': workspace },
        body: '{}',
      },
      env,
    )
  assert.equal((await read(original)).status, 200)
  for (const actor of [member, other]) {
    const stale = await read(await session(actor))
    assert.equal(stale.status, 409)
    const error = (await stale.json()) as { error: { code: string }; data?: unknown }
    assert.equal(error.error.code, 'WORKSPACE_CHANGED')
    assert.equal(error.data, undefined)
  }
})

test('WebMCP calls require the current browser session and advertised tool catalog', async () => {
  const { env, owner, member, other } = await setup()
  const session = browserSignIn(env)
  const cookie = await session(owner)
  const workspace = await workspaceMarker(env, cookie)
  const endpoint = env.PUBLIC_URL + '/v1/tools'
  async function discover(activeCookie = cookie, marker = workspace) {
    const response = await app.request(
      endpoint,
      { headers: { cookie: activeCookie, 'x-workspace': marker, 'x-webmcp': 'discover' } },
      env,
    )
    assert.equal(response.status, 200)
    const revision = response.headers.get('x-webmcp')
    assert.ok(revision)
    const { tools } = (await response.json()) as { tools: { name: string }[] }
    return { revision, names: tools.map(({ name }) => name) }
  }
  function call(name: string, args: object, revision: string, activeCookie = cookie, marker = workspace) {
    return app.request(
      endpoint + '/' + name,
      {
        method: 'POST',
        headers: {
          cookie: activeCookie,
          origin: env.PUBLIC_URL,
          'content-type': 'application/json',
          'x-workspace': marker,
          'x-webmcp': revision,
        },
        body: JSON.stringify(args),
      },
      env,
    )
  }
  async function expectError(response: Response, status: number, code: string) {
    assert.equal(response.status, status)
    const body = (await response.json()) as { error: { code: string }; data?: unknown }
    assert.equal(body.error.code, code)
    assert.equal(body.data, undefined)
  }

  const initial = await discover()
  assert.ok(initial.names.includes('teams_create'))
  assert.ok(initial.names.includes('tasks_handoff'))
  const team = { name: 'Studio', idempotency_key: 'webmcp-team' }
  const preview = (payload: object) => call('teams_create?dry_run=true', payload, initial.revision)
  for (const proposal of [team, { name: 'Without a key' }]) {
    const check = await preview(proposal)
    assert.equal(check.status, 200)
    assert.deepEqual(((await check.json()) as { data: unknown }).data, { valid: true, executed: false })
  }
  const created = await call('teams_create', team, initial.revision)
  assert.equal(created.status, 200)
  const first = ((await created.json()) as { data: { ref: string; replayed?: boolean } }).data
  assert.ok(first.ref && !first.replayed)
  const recovered = ((await (await preview(team)).json()) as { data: { ref: string; replayed?: boolean } })
    .data
  assert.equal(recovered.replayed, true)
  assert.equal(recovered.ref, first.ref)
  await expectError(await preview({ ...team, name: 'Different request' }), 409, 'IDEMPOTENCY_CONFLICT')
  const retried = await call('teams_create', team, initial.revision)
  assert.equal(retried.status, 200)
  const replay = (await retried.json()) as { data: { replayed?: boolean } }
  assert.equal(replay.data.replayed, true)

  const exported = await call('exports_create', { kind: 'customers' }, initial.revision)
  assert.equal(exported.status, 200)
  const { data } = (await exported.json()) as { data: { download_path: string } }
  const download = (sessionCookie: string) =>
    app.request(
      env.PUBLIC_URL + data.download_path,
      {
        headers: { cookie: sessionCookie, 'x-workspace': workspace, 'x-webmcp': initial.revision },
      },
      env,
    )
  assert.equal((await download(cookie)).status, 200)

  // The second device signs in after the resend cooldown in this isolated database.
  await env.DB.prepare('UPDATE otp_limits SET last_sent=last_sent-61000').run()
  for (const actor of [owner, member, other]) {
    const nextCookie = await session(actor)
    const nextWorkspace = await workspaceMarker(env, nextCookie)
    const attempt = { name: 'Unexpected' }
    await expectError(
      await call('teams_create', attempt, initial.revision, nextCookie, nextWorkspace),
      409,
      'WORKSPACE_CHANGED',
    )
    if (actor === owner) await expectError(await download(nextCookie), 409, 'WORKSPACE_CHANGED')
    if (actor === member) {
      const current = await discover(nextCookie, nextWorkspace)
      for (const action of ['teams_create', 'briefs_reassign', 'schedules_workday'])
        assert.ok(!current.names.includes(action))
      await expectError(
        await call('teams_create', attempt, current.revision, nextCookie, nextWorkspace),
        403,
        'FORBIDDEN',
      )
    }
  }

  await invoke(env, owner, 'features_set', { feature: 'projects', enabled: false })
  await expectError(await call('tasks_handoff', {}, initial.revision), 409, 'WORKSPACE_CHANGED')
  const current = await discover()
  assert.notEqual(current.revision, initial.revision)
  assert.ok(!current.names.includes('tasks_handoff'))
  await expectError(await call('tasks_handoff', {}, current.revision), 403, 'FORBIDDEN')

  for (const actor of [owner, other]) {
    const { items } = await invoke(env, actor, 'teams_list', {})
    assert.deepEqual(
      items.map((team: { name: string }) => team.name),
      actor === owner ? ['Studio'] : [],
    )
  }
})

test('A composed Today view detects a revoked task without revealing changes outside its audience', async () => {
  const { env, owner, member } = await setup()
  const run = (op: string, args: object) => invoke(env, owner, op, args)
  const team = await run('teams_create', { name: 'Studio' })
  await run('teams_set_member', { team_ref: team.ref, member_ref: 'member' })
  const customer = await run('customers_create', { name: 'Client', owner_ref: 'member' })
  const project = await run('projects_create', {
    team_ref: team.ref,
    name: 'Launch',
    customer_ref: customer.ref,
  })
  const snapshot = () => visibleWorkRevision(env, member)
  const empty = await snapshot()
  await run('tasks_create', { title: 'Private', project_ref: project.ref, assignee_ref: 'me' })
  assert.equal(await snapshot(), empty)
  const task = await run('tasks_create', {
    title: 'Review',
    project_ref: project.ref,
    assignee_ref: 'member',
  })
  const visible = await snapshot()
  assert.notEqual(visible, empty)
  await run('access_grant', {
    kind: 'task',
    ref: task.ref,
    subject_type: 'user',
    subject_ref: 'member',
    effect: 'deny',
    expected_version: 1,
  })
  assert.equal(await snapshot(), empty)
  await run('access_grant', {
    kind: 'customer',
    ref: customer.ref,
    subject_type: 'user',
    subject_ref: 'member',
    effect: 'deny',
    expected_version: 1,
  })
  assert.notEqual(await snapshot(), empty)
})
