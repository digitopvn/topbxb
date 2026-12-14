import { test } from 'node:test'
import assert from 'node:assert/strict'
import { app } from '../src/app.js'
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
      body: JSON.parse(text.startsWith('event:') || text.startsWith('data:') ? text.split('data: ')[1] : text),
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
        headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', ...headers },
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
  assert.match((await rpc('resources/read', { uri: 'ui://topbxb/brief.html' })).contents[0].text, /ui\/initialize/)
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
