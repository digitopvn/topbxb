import { test } from 'node:test'
import assert from 'node:assert/strict'
import { app } from '../src/app.js'
import { chatUser } from '../src/webchat.js'
import { digest } from '../src/shared.js'
import { setup } from './fixtures.js'
import { client } from './hosted.js'

const configured = {
  DEWEE_CCP_CHAT_URL: 'https://ccp.example.org/api/public/webchat/v1/wci_abcdefghijklmnopqrstuvwxyz',
  DEWEE_WEBCHAT_INTEGRATION_ID: 'wci_abcdefghijklmnopqrstuvwxyz',
  DEWEE_WEBCHAT_INTEGRATION_SECRET: 'dwc_' + 'a'.repeat(40),
  DEWEE_WEBCHAT_SECRET: 'b'.repeat(48),
  DEWEE_IDENTITY_APP_ID: '00000000-0000-4000-8000-000000000001',
  DEWEE_IDENTITY_ASSERTION_SECRET: 'c'.repeat(48),
}

test('Website chat stays off until it is configured', async () => {
  const { env } = await setup()
  const res = await app.request(env.PUBLIC_URL + '/api/dewee/config', {}, env)
  assert.equal(res.status, 404)
})

test('Website chat serves only a signed-in member and never another origin', async () => {
  const base = await setup()
  const env = Object.assign(base.env, configured)
  let code = ''
  env.EMAIL_TRANSPORT = async (_, __, text) => {
    code = text.match(/\d{6}/)?.[0] ?? ''
  }
  const { send, connect, origin } = client(env)
  const start = (headers: Record<string, string>) =>
    app.request(origin + '/api/dewee/session', { method: 'POST', headers, body: '{}' }, env)
  const anonymous = await start({ origin, 'content-type': 'application/json' })
  assert.equal(anonymous.status, 401)
  assert.equal((await start({ origin: 'https://evil.example', 'content-type': 'application/json' })).status, 403)

  await send('/login', { email: base.owner.email })
  const signedIn = await send('/login', { email: base.owner.email, otp: code })
  connect(signedIn)
  await send('/organizations')
  const cookie = signedIn.headers
    .getSetCookie()
    .map((value) => value.split(';')[0])
    .join('; ')
  // The widget's own bearer token must not replace the cookie sign-in.
  const request = new Request(origin + '/api/dewee/chat', {
    headers: { cookie, authorization: 'Bearer visitor-token' },
  })
  const person = await chatUser(request, env)
  // One opaque ID per person and company.
  assert.equal(person?.subject, await digest(base.owner.orgId + '/' + base.owner.userId))

  const calls: string[] = []
  const real = globalThis.fetch
  globalThis.fetch = async (input) => {
    calls.push(new URL(input instanceof Request ? input.url : String(input)).origin)
    return Response.json({ error: { code: 'UNAVAILABLE' } }, { status: 503 })
  }
  try {
    const session = await start({ origin, cookie, 'content-type': 'application/json' })
    // A failed exchange never falls back to an anonymous session.
    assert.ok(session.status >= 500, 'status ' + session.status)
    assert.ok(calls.length && calls.every((url) => url === 'https://ccp.example.org'))
    // A failing or misconfigured chat never blocks signing out.
    env.DEWEE_IDENTITY_APP_ID = 'not-a-uuid'
    const out = await app.request(
      origin + '/logout',
      { method: 'POST', headers: { origin, cookie }, body: new URLSearchParams({ chat_hint: 'x' }) },
      Object.assign({}, env),
    )
    assert.equal(out.status, 303)
  } finally {
    globalThis.fetch = real
  }
})
