import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash, randomBytes } from 'node:crypto'
import { authenticate, authRoutes, connectionTools } from '../src/auth/index.js'
import { setup } from './fixtures.js'
import type { Env } from '../src/shared.js'

function client(env: Env) {
  const origin = new URL(env.PUBLIC_URL).origin
  let cookie = ''
  const send = (path: string, form?: Record<string, string>, json?: object) => {
    const headers = new Headers({ origin, cookie, 'accept-language': 'en', 'cf-connecting-ip': '192.0.2.14' })
    if (json) headers.set('content-type', 'application/json')
    const body = json ? JSON.stringify(json) : form ? new URLSearchParams(form) : undefined
    return authRoutes.request(new URL(path, origin), { method: body ? 'POST' : 'GET', headers, body }, env)
  }
  const connect = (response: Response) => {
    cookie = response.headers
      .getSetCookie()
      .map((s) => s.split(';')[0])
      .join('; ')
    assert.ok(cookie, 'Missing session cookie')
  }
  const actor = (path: string, token?: string) =>
    authenticate(
      new Request(origin + path, {
        headers: token ? { authorization: 'Bearer ' + token } : { cookie },
      }),
      env,
    )
  return { origin, send, connect, actor }
}

test('Only invited people can sign in, and an email code creates only one session', async () => {
  const { env, owner } = await setup()
  let code = ''
  env.EMAIL_TRANSPORT = async (_, __, text) => {
    code = text.match(/\d{6}/)?.[0] ?? ''
  }
  const { send, connect, actor, origin } = client(env)
  const email = owner.email
  const rejected = await authRoutes.request(
    origin + '/login',
    { method: 'POST', body: new URLSearchParams({ email }) },
    env,
  )
  assert.equal(rejected.status, 403)
  assert.equal((await send('/login', { email: 'outsider@example.org' })).status, 200)
  assert.ok(!code)
  assert.equal((await send('/login', { email })).status, 200)
  assert.ok(code)
  assert.equal((await send('/login', { email })).status, 429)
  const stored = await env.DB.prepare('SELECT value FROM verification WHERE identifier=?')
    .bind('sign-in-otp-' + email)
    .first<string>('value')
  assert.ok(stored && !stored.startsWith(code), 'Code should be hashed')
  const attempts = await Promise.all([send('/login', { email, otp: code }), send('/login', { email, otp: code })])
  assert.deepEqual(attempts.map((r) => r.status).sort(), [303, 400])
  connect(attempts.find((r) => r.ok || r.status === 303)!)
  assert.equal((await send('/organizations')).headers.get('location'), '/app')
  assert.equal((await actor('/app'))?.userId, owner.userId)
  assert.equal(await actor('/mcp'), null)
  assert.equal((await send('/logout', {})).status, 303)
  assert.equal(await actor('/app'), null)
})

test('Dewee DCR and PKCE bind each opaque grant to the chosen company and resource', async () => {
  const { env, owner, other } = await setup()
  let otp = ''
  env.EMAIL_TRANSPORT = async (_, __, body) => {
    otp = body.match(/\d{6}/)?.[0] ?? ''
  }
  const { send, origin, connect, actor } = client(env)
  await env.DB.prepare('INSERT INTO invites(org_id,email,role,expires_at) VALUES(?,?,?,?)')
    .bind(other.orgId, owner.email, 'member', new Date(Date.now() + 3600000).toISOString())
    .run()
  const resource = origin + '/mcp'
  const protectedResource = (await (await send('/.well-known/oauth-protected-resource/mcp')).json()) as any
  assert.equal(protectedResource.resource, resource)
  const metadata = (await (await send('/.well-known/oauth-authorization-server/api/auth')).json()) as any
  assert.equal(metadata.issuer, protectedResource.authorization_servers[0])
  assert.deepEqual(metadata.code_challenge_methods_supported, ['S256'])
  const redirect_uri = 'https://client.example.org/mcp/callback'
  const registration = await send(metadata.registration_endpoint, undefined, {
    client_name: 'Dewee',
    redirect_uris: [redirect_uri],
    token_endpoint_auth_method: 'none',
    grant_types: ['authorization_code', 'refresh_token'],
    response_types: ['code'],
    application_type: 'web',
  })
  assert.ok(registration.ok, 'registration status ' + registration.status)
  const { client_id } = (await registration.json()) as any
  const code_verifier = randomBytes(40).toString('base64url')
  const code_challenge = createHash('sha256').update(code_verifier).digest('base64url')
  const scope = 'work:read offline_access'
  const authorize =
    metadata.authorization_endpoint +
    '?' +
    new URLSearchParams({
      response_type: 'code',
      client_id,
      state: 'roundtrip',
      resource,
      redirect_uri,
      scope,
      code_challenge,
      code_challenge_method: 'S256',
    })
  const start = await send(authorize)
  assert.equal(start.status, 302)
  const login = start.headers.get('location')!
  assert.equal(new URL(login, origin).pathname, '/login')
  assert.equal((await send(login, { email: owner.email })).status, 200)
  assert.ok(otp)
  const signedIn = await send(login, { email: owner.email, otp })
  assert.equal(signedIn.status, 303)
  connect(signedIn)
  const consent = signedIn.headers.get('location')!
  assert.equal(new URL(consent, origin).pathname, '/consent')
  assert.equal((await send(consent)).status, 200)
  assert.equal((await send(consent, { org: 'unknown', decision: 'allow' })).status, 403)
  const approve = await send(consent, { org: other.orgId, decision: 'allow' })
  assert.equal(approve.status, 303)
  const callback = new URL(approve.headers.get('location')!)
  assert.equal(callback.origin, new URL(redirect_uri).origin)
  assert.equal(callback.searchParams.get('state'), 'roundtrip')
  assert.equal(callback.searchParams.get('iss'), metadata.issuer)
  const code = callback.searchParams.get('code')!
  assert.ok(code)
  const exchange = { grant_type: 'authorization_code', client_id, redirect_uri, code, code_verifier, resource }
  const response = await send(metadata.token_endpoint, exchange)
  assert.equal(response.status, 200)
  const token = (await response.json()) as any
  const member = await actor('/mcp', token.access_token)
  assert.equal(member?.orgId, other.orgId)
  assert.equal(member?.role, 'member')
  assert.ok(!member?.scopes.includes('work:write'))
  assert.equal(await actor('/v1/me', token.access_token), null)
  const refresh = { grant_type: 'refresh_token', refresh_token: token.refresh_token, resource, client_id }
  const rotated = await send(metadata.token_endpoint, refresh)
  assert.equal(rotated.status, 200)
  const next = (await rotated.json()) as any
  assert.ok(next.refresh_token && token.refresh_token !== next.refresh_token)
  assert.equal((await actor('/mcp', next.access_token))?.orgId, other.orgId)
  assert.equal(
    (
      await send(metadata.revocation_endpoint, {
        client_id,
        token: next.refresh_token,
        token_type_hint: 'refresh_token',
      })
    ).status,
    200,
  )
  assert.equal(await actor('/mcp', next.access_token), null)
  assert.equal(
    (await send(metadata.token_endpoint, { ...refresh, refresh_token: next.refresh_token })).status,
    400,
  )
  assert.equal((await send(metadata.token_endpoint, exchange)).status, 400)

  async function authorizeCompany(org: string) {
    const approval = await send(consent, { org, decision: 'allow' })
    const code = new URL(approval.headers.get('location')!).searchParams.get('code')!
    assert.ok(code)
    return { ...exchange, code }
  }
  const repeated = await authorizeCompany(owner.orgId)
  const pair = await Promise.all([
    send(metadata.token_endpoint, repeated),
    send(metadata.token_endpoint, repeated),
  ])
  assert.deepEqual(pair.map((r) => r.status).sort(), [200, 400])
  const grantFor = async (org: string) =>
    (await (await send(metadata.token_endpoint, await authorizeCompany(org))).json()) as { access_token: string }
  const primary = await grantFor(owner.orgId)
  const secondary = await grantFor(other.orgId)
  assert.equal((await actor('/mcp', primary.access_token))?.orgId, owner.orgId)
  const secondaryActor = await actor('/mcp', secondary.access_token)
  assert.ok(secondaryActor)
  const { connections } = await connectionTools.connections_list.run(env, secondaryActor, {})
  assert.equal(connections.length, 1)
  const { connection_ref } = connections[0]
  assert.deepEqual((await connectionTools.connections_list.run(env, other, {})).connections, [])
  for (const wrong of [owner, other]) {
    await assert.rejects(connectionTools.connections_revoke.run(env, wrong, { connection_ref }))
  }
  assert.equal((await actor('/mcp', secondary.access_token))?.orgId, other.orgId)
  assert.equal((await send('/organizations', { org: other.orgId })).status, 303)
  assert.equal((await actor('/app'))?.orgId, other.orgId)
  assert.equal((await send('/connections', { connection_ref })).status, 303)
  assert.equal(await actor('/mcp', secondary.access_token), null)
  assert.equal((await actor('/mcp', primary.access_token))?.orgId, owner.orgId)
  const reactivate = await grantFor(other.orgId)
  assert.equal((await actor('/mcp', reactivate.access_token))?.role, 'member')
  const update = env.DB.prepare('UPDATE memberships SET active=? WHERE org_id=? AND user_id=?')
  for (const active of [0, 1]) {
    await update.bind(active, other.orgId, owner.userId).run()
    assert.equal(await actor('/mcp', reactivate.access_token), null)
    assert.equal((await actor('/mcp', primary.access_token))?.orgId, owner.orgId)
  }
})

test('Replacing a consent retires older tokens and unredeemed codes for this client', async () => {
  const { env, owner } = await setup()
  const { origin, send, connect, actor } = client(env)
  let otp = ''
  env.EMAIL_TRANSPORT = async (_, __, text) => {
    otp = text.match(/\d{6}/)?.[0] ?? ''
  }
  await send('/login', { email: owner.email })
  connect(await send('/login', { email: owner.email, otp }))
  const redirect_uri = 'https://client.example.org/callback'
  const registration = await send('/api/auth/oauth2/register', undefined, {
    client_name: 'Single client',
    redirect_uris: [redirect_uri],
    token_endpoint_auth_method: 'none',
    grant_types: ['authorization_code', 'refresh_token'],
    response_types: ['code'],
    application_type: 'web',
  })
  const { client_id } = (await registration.json()) as { client_id: string }
  const tokenPath = '/api/auth/oauth2/token'
  async function issue(scope: string, resource: string) {
    const code_verifier = randomBytes(38).toString('base64url')
    const code_challenge = createHash('sha256').update(code_verifier).digest('base64url')
    const request = await send(
      '/api/auth/oauth2/authorize?' +
        new URLSearchParams({
          client_id,
          redirect_uri,
          code_challenge,
          resource,
          scope,
          response_type: 'code',
          state: 'approval',
          code_challenge_method: 'S256',
        }),
    )
    const consent = request.headers.get('location')!
    const approval = await send(consent, { org: owner.orgId, decision: 'allow' })
    const code = new URL(approval.headers.get('location')!).searchParams.get('code')!
    assert.ok(code)
    return { client_id, redirect_uri, code_verifier, code, resource, grant_type: 'authorization_code' }
  }
  async function exchange(args: Record<string, string>) {
    const result = await send(tokenPath, args)
    assert.equal(result.status, 200)
    return (await result.json()) as { access_token: string; refresh_token: string }
  }
  const resource = origin + '/mcp'
  const full = 'work:read work:write org:admin offline_access'
  const old = await exchange(await issue(full, resource))
  const previous = await actor('/mcp', old.access_token)
  assert.ok(previous?.consentId)
  const { mcp } = await import('../src/mcp.js')
  const { runExports } = await import('../src/export-tasks.js')
  async function task(
    actorContext: NonNullable<typeof previous>,
    method: string,
    fields: Record<string, string | object>,
  ) {
    const version = '2026-07-28'
    const params = {
      ...fields,
      _meta: {
        'io.modelcontextprotocol/protocolVersion': version,
        'io.modelcontextprotocol/clientCapabilities': { extensions: { 'io.modelcontextprotocol/tasks': {} } },
      },
    }
    const request = new Request(resource, {
      method: 'POST',
      headers: {
        'Mcp-Name': String(fields.name || fields.taskId),
        'Mcp-Method': method,
        'MCP-Protocol-Version': version,
        Accept: 'application/json, text/event-stream',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    })
    return ((await (await mcp(request, env, actorContext)).json()) as any).result
  }
  const { taskId } = await task(previous, 'tools/call', {
    name: 'exports_create',
    arguments: { kind: 'customers' },
  })
  assert.ok(taskId)
  await env.DB.prepare("UPDATE oauthAccessToken SET expiresAt=datetime('now','-1 minute') WHERE id=?")
    .bind(previous.oauthId!)
    .run()
  await runExports(env)
  assert.equal(
    await env.DB.prepare('SELECT state FROM export_tasks WHERE id=?').bind(taskId).first('state'),
    'working',
  )
  const rotated = await exchange({
    grant_type: 'refresh_token',
    client_id,
    resource,
    refresh_token: old.refresh_token,
  })
  const renewed = await actor('/mcp', rotated.access_token)
  assert.ok(renewed?.consentId)
  assert.equal(renewed.consentId, previous.consentId)
  assert.notEqual(renewed.oauthId, previous.oauthId)
  await runExports(env)
  assert.equal((await task(renewed, 'tasks/get', { taskId })).status, 'completed')
  const pending = await issue('offline_access work:read org:admin work:write', resource)
  assert.ok((await actor('/mcp', rotated.access_token))?.scopes.includes('work:write'))
  const restricted = await exchange(await issue('work:read offline_access', resource))
  assert.ok(await actor('/mcp', restricted.access_token))
  assert.equal(await env.DB.prepare('SELECT 1 FROM export_tasks WHERE id=?').bind(taskId).first(), null)
  assert.equal(await actor('/mcp', rotated.access_token), null)
  assert.equal(await actor('/mcp', old.access_token), null)
  assert.equal((await send(tokenPath, pending)).status, 400)
  assert.equal(
    (await send(tokenPath, { grant_type: 'refresh_token', client_id, resource, refresh_token: old.refresh_token }))
      .status,
    400,
  )
  const moved = await exchange(await issue('work:read offline_access', origin + '/v1'))
  assert.ok(await actor('/v1/tools', moved.access_token))
  assert.equal(await actor('/mcp', restricted.access_token), null)
})
