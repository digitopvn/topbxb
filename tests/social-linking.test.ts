import { test } from 'node:test'
import assert from 'node:assert/strict'
import { authRoutes } from '../src/auth/index.js'
import { setup } from './fixtures.js'
import { client } from './hosted.js'

async function attempt(verified: boolean) {
  const { env, owner } = await setup()
  Object.assign(env, { GITHUB_CLIENT_ID: 'id', GITHUB_CLIENT_SECRET: 'secret' })
  let code = ''
  env.EMAIL_TRANSPORT = async (_, __, text) => {
    code = text.match(/\d{6}/)?.[0] ?? ''
  }
  const { send, origin } = client(env)
  // The person already has an account from an email code.
  await send('/login', { email: owner.email })
  await send('/login', { email: owner.email, otp: code })

  const real = globalThis.fetch
  globalThis.fetch = async (input) => {
    const url = input instanceof Request ? input.url : String(input)
    if (url.includes('/login/oauth/access_token'))
      return Response.json({ access_token: 'token', token_type: 'bearer', scope: 'user:email' })
    if (url.endsWith('/user/emails'))
      return Response.json([{ email: owner.email, primary: true, verified }])
    if (url.endsWith('/user'))
      return Response.json({ id: 42, login: 'person', name: 'Person', email: owner.email })
    throw new Error('Unexpected request ' + url)
  }
  try {
    const form = new URLSearchParams({ provider: 'github' })
    const started = await authRoutes.request(origin + '/login', { method: 'POST', headers: { origin }, body: form }, env)
    const state = new URL(started.headers.get('location')!).searchParams.get('state')!
    const cookie = started.headers
      .getSetCookie()
      .map((value) => value.split(';')[0])
      .join('; ')
    const back = await authRoutes.request(
      origin + '/api/auth/callback/github?code=abc&state=' + encodeURIComponent(state),
      { headers: { cookie } },
      env,
    )
    const linked = await env.DB.prepare("SELECT COUNT(*) n FROM account WHERE providerId='github'").first<number>('n')
    const users = await env.DB.prepare('SELECT COUNT(*) n FROM "user"').first<number>('n')
    return { location: back.headers.get('location')!, linked, users }
  } finally {
    globalThis.fetch = real
  }
}

test('A verified GitHub address joins the existing account', async () => {
  const result = await attempt(true)
  assert.match(result.location, /\/organizations$/)
  assert.equal(result.linked, 1)
  assert.equal(result.users, 1)
})

test('An unverified GitHub address never joins an account', async () => {
  const result = await attempt(false)
  assert.match(result.location, /failed=1/)
  assert.equal(result.linked, 0)
})
