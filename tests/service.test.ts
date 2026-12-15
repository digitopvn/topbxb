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

test('Dashboard tools reject an old tab after a different user or organization signs in', async () => {
  const { env, owner, member, other } = await setup()
  const base = env.PUBLIC_URL
  let otp = ''
  env.EMAIL_TRANSPORT = async (_, __, text) => {
    otp = text.match(/\d{6}/)?.[0] ?? ''
  }
  async function session({ email }: Actor) {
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
  const original = await session(owner)
  const page = await app.request(base + '/app', { headers: { cookie: original } }, env)
  assert.equal(page.headers.get('x-frame-options'), 'DENY')
  const workspace = (await page.text()).match(/<meta name="workspace" content="([^"]+)"/)?.[1]
  assert.ok(workspace)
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
