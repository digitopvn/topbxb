import assert from 'node:assert/strict'
import { createHash, randomBytes } from 'node:crypto'
import type { TestContext } from 'node:test'
import { app } from '../src/app.js'
import type { Actor, Env } from '../src/shared.js'
import { client } from './hosted.js'
import { listenHTTPS } from './reminder-receiver.js'

export async function personalMcp(env: Env, member: Actor) {
  const { origin, connect, send } = client(env)
  const metadata = (await (await send('/.well-known/oauth-authorization-server/api/auth')).json()) as any
  const redirect_uri = 'https://client.example.org/mcp/callback'
  const registration = await send(metadata.registration_endpoint, undefined, {
    client_name: 'Dewee',
    redirect_uris: [redirect_uri],
    token_endpoint_auth_method: 'none',
    grant_types: ['authorization_code', 'refresh_token'],
    response_types: ['code'],
    application_type: 'web',
  })
  const { client_id } = (await registration.json()) as any
  const resource = origin + '/mcp'
  const code_verifier = randomBytes(40).toString('base64url')
  const start = await send(
    metadata.authorization_endpoint +
      '?' +
      new URLSearchParams({
        response_type: 'code',
        client_id,
        resource,
        redirect_uri,
        state: 'private-reminders',
        scope: 'work:read work:write',
        code_challenge_method: 'S256',
        code_challenge: createHash('sha256').update(code_verifier).digest('base64url'),
      }),
  )
  const login = start.headers.get('location')!
  let otp = ''
  const previous = env.EMAIL_TRANSPORT
  env.EMAIL_TRANSPORT = async (_, __, body) => {
    otp = body.match(/\d{6}/)?.[0] ?? ''
  }
  await send(login, { email: member.email })
  assert.ok(otp)
  env.EMAIL_TRANSPORT = previous
  const signedIn = await send(login, { email: member.email, otp })
  connect(signedIn)
  async function grant(org: string) {
    const approval = await send(signedIn.headers.get('location')!, {
      org,
      decision: 'allow',
      'grant_work:write': 'yes',
    })
    const code = new URL(approval.headers.get('location')!).searchParams.get('code')!
    const exchange = await send(metadata.token_endpoint, {
      grant_type: 'authorization_code',
      client_id,
      redirect_uri,
      code,
      code_verifier,
      resource,
    })
    const { access_token } = (await exchange.json()) as any
    assert.ok(access_token)
    return access_token
  }
  const primary = await grant(member.orgId)
  return async (token?: string, args = {}, lang = 'vi', org = member.orgId, tool = 'reminders_connect') => {
    const access_token = org === member.orgId ? primary : await grant(org)
    const response = await app.request(
      resource,
      {
        method: 'POST',
        headers: {
          Authorization: 'Bearer ' + access_token,
          Accept: 'application/json, text/event-stream',
          'Content-Type': 'application/json',
          'Accept-Language': lang,
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method: 'tools/call',
          params: {
            name: tool,
            arguments: args,
            _meta: token ? { 'sh.dewee/privateReminder': { token } } : {},
          },
        }),
      },
      env,
    )
    const text = await response.text()
    assert.equal(response.status, 200)
    if (token) assert.ok(!text.includes(token), 'Credentials must never appear in the response')
    return JSON.parse(text.startsWith('{') ? text : text.split('data: ')[1]).result
  }
}

// Exercise actual TLS and the deployed request/receipt shapes against a local recipient.
export async function privateReceiver(t: TestContext, env: Env) {
  type Offer = {
    ref: string
    state: string
    channel: string
    binding?: string
    company?: string
  }
  const offers = new Map<string, Offer>()
  function offer(channel = 'discord') {
    const token = 'dpr_' + randomBytes(32).toString('base64url')
    const route: Offer = {
      ref: crypto.randomUUID(),
      state: 'pending',
      channel,
    }
    offers.set('Bearer ' + token, route)
    return { token, route }
  }
  const calls: { content: string; id: string; ref: string; receipt: string }[] = []
  const behavior = {
    delivery: 'sent',
    unlink: true,
    requests: 0,
    wrongWorker: false,
    refusedId: '',
  }
  env.DEWEE_REMINDER_KEY = randomBytes(32).toString('base64url')
  env.DEWEE_REMINDER_ORIGIN = await listenHTTPS(t, async (req, res) => {
    behavior.requests++
    const route = offers.get(req.headers.authorization ?? '')
    if (!route || req.method !== 'POST' || !req.url?.startsWith('/v1/private-reminders/')) {
      res.writeHead(403).end()
      return
    }
    let raw = ''
    for await (const chunk of req) raw += chunk
    const input = JSON.parse(raw)
    const path = req.url.split('/').at(-1)
    const { binding, company, content } = input
    if (path === 'register' && !route.binding && /^[0-9a-f]{64}$/.test(binding)) {
      route.binding = binding
      route.company = company
    }
    if (route.binding !== binding || !route.company) {
      res.writeHead(403).end()
      return
    }
    if (path === 'status' && ['expired', 'revoked'].includes(route.state)) {
      res.writeHead(403).end()
      return
    }
    if (path === 'deliver') {
      const id = String(req.headers['idempotency-key'])
      if (behavior.wrongWorker) {
        behavior.wrongWorker = false
        behavior.refusedId = id
        res
          .writeHead(503, {
            'Dewee-Delivery-State': 'not-attempted',
            'Retry-After': '1',
          })
          .end()
        return
      }
      const receipt = crypto.randomUUID()
      calls.push({ id, content, ref: route.ref, receipt })
      if (route.state !== 'active' || behavior.delivery === 'denied') res.writeHead(403).end()
      else if (behavior.delivery === 'interrupted') res.destroy()
      else if (behavior.delivery === 'unavailable') res.writeHead(503).end()
      else if (behavior.delivery === 'busy') res.writeHead(429).end()
      else
        res.end(
          JSON.stringify({
            status: 'sent',
            call_id: receipt,
            ref: behavior.delivery === 'wrong' ? crypto.randomUUID() : route.ref,
          }),
        )
      return
    }
    if (path === 'unlink') {
      if (!behavior.unlink) {
        res.writeHead(503).end()
        return
      }
      route.state = 'revoked'
    }
    if (!['unlink', 'register', 'status'].includes(path ?? '')) {
      res.writeHead(404).end()
      return
    }
    res.end(
      JSON.stringify({
        ref: route.ref,
        company: route.company,
        channel: route.channel,
        state: route.state,
        service: 'TOPBXB',
      }),
    )
  })
  return { calls, offer, behavior }
}
