import { test, type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { promisify } from 'node:util'
import { execFile } from 'node:child_process'
import { once } from 'node:events'
import { mkdtemp, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { serve } from '@hono/node-server'
import { setup } from './fixtures.js'
import { client } from './hosted.js'
import { app } from '../src/app.js'

async function signInCli(t: TestContext, offline: boolean) {
  const { env, owner } = await setup()
  const config = await mkdtemp(join(tmpdir(), 'topbxb-cli-'))
  const previous = process.env.XDG_CONFIG_HOME
  process.env.XDG_CONFIG_HOME = config
  const server = serve({ fetch: (req) => app.fetch(req, env), hostname: '127.0.0.1', port: 0 })
  t.after(async () => {
    server.close()
    if (previous === undefined) delete process.env.XDG_CONFIG_HOME
    else process.env.XDG_CONFIG_HOME = previous
    await rm(config, { recursive: true, force: true })
  })
  await once(server, 'listening')
  const address = server.address()
  assert.ok(address && typeof address !== 'string')
  const origin = (env.PUBLIC_URL = 'http://127.0.0.1:' + address.port)
  // Each import captures the private config directory of this test.
  const script = new URL('../scripts/topbxb-oauth.mjs', import.meta.url)
  script.searchParams.set('fixture', config)
  const { login } = await import(script.href)
  let otp = ''
  env.EMAIL_TRANSPORT = async (_, __, body) => {
    otp = body.match(/\d{6}/)?.[0] ?? ''
  }
  const navigate = async (href: string) => {
    const start = await fetch(href, { redirect: 'manual' })
    // Node fetch sends Sec-Fetch-Mode: cors. Better Auth gives fetch clients the URL as JSON.
    const target =
      start.status === 302 ? start.headers.get('location')! : ((await start.json()) as { url: string }).url
    const page = new URL(target, origin)
    assert.equal(page.pathname, '/login')
    const post = (url: URL, data: Record<string, string>, cookie = '') =>
      fetch(url, {
        method: 'POST',
        redirect: 'manual',
        headers: { origin, cookie },
        body: new URLSearchParams(data),
      })
    const email = owner.email
    assert.equal((await post(page, { email })).status, 200)
    assert.ok(otp)
    const signIn = await post(page, { email, otp })
    const cookie = signIn.headers
      .getSetCookie()
      .map((c) => c.split(';')[0])
      .join('; ')
    const consent = new URL(signIn.headers.get('location')!, origin)
    assert.equal(consent.pathname, '/consent')
    const approved = await post(
      consent,
      {
        org: owner.orgId,
        decision: 'allow',
        'grant_work:write': 'yes',
        'grant_org:admin': 'yes',
        ...(offline && { grant_offline_access: 'yes' }),
      },
      cookie,
    )
    const callback = new URL(approved.headers.get('location')!, origin)
    assert.equal(callback.hostname, '127.0.0.1')
    assert.equal((await fetch(callback)).status, 200)
  }
  await login(origin, 'work:read work:write org:admin', (url: string, reject: (error: unknown) => void) =>
    navigate(url).catch(reject),
  )
  const directory = join(config, 'topbxb')
  const [file] = await readdir(directory)
  const path = join(directory, file)
  if (process.platform !== 'win32') assert.equal((await stat(path)).mode & 0o777, 0o600)
  const saved = async () => JSON.parse(await readFile(path, 'utf8'))
  const expire = async () => writeFile(path, JSON.stringify({ ...(await saved()), expires: Date.now() - 1 }))
  async function run(...args: string[]) {
    const { stdout } = await promisify(execFile)(process.execPath, ['scripts/topbxb.mjs', ...args, '--json'], {
      env: { XDG_CONFIG_HOME: config, TOPBXB_URL: origin },
      timeout: 15000,
    })
    return JSON.parse(stdout)
  }
  return { owner, directory, saved, expire, run, actor: client(env).actor }
}

test('CLI uses loopback PKCE, sends only REST grants and supports server-side dry runs', async (t) => {
  const { owner, directory, saved, expire, run } = await signInCli(t, true)
  const first = await saved()
  assert.ok(first.refresh)
  await expire()
  assert.equal((await run('whoami')).data.member_ref, owner.userId)
  const renewed = await saved()
  assert.ok(renewed.refresh && renewed.refresh !== first.refresh)
  assert.equal((await run('teams_create', '--help')).scope, 'org:admin')
  assert.equal((await run('teams_create', '{"name":"Marketing"}', '--dry-run')).data.executed, false)
  assert.equal((await run('teams_list')).data.items.length, 0)
  await run('teams_create', '{"name":"Marketing"}', '--idempotency-key', 'create-one')
  assert.equal(
    (await run('teams_create', '{"name":"Marketing"}', '--idempotency-key', 'create-one')).data.replayed,
    true,
  )
  assert.equal((await run('teams_list')).data.items.length, 1)
  assert.equal((await run('logout')).signed_out, true)
  assert.deepEqual(await readdir(directory), [])
})

test('CLI login without offline access works until expiry and logout revokes the access token', async (t) => {
  const { owner, directory, saved, expire, run, actor } = await signInCli(t, false)
  const session = await saved()
  assert.ok(!session.refresh)
  assert.equal((await run('whoami')).data.member_ref, owner.userId)
  await expire()
  await assert.rejects(run('whoami'), { code: 3, stderr: /topbxb login/ })
  // Only the CLI clock has expired the login. The server must still revoke the live grant.
  assert.ok(await actor('/v1/tools', session.access))
  assert.equal((await run('logout')).signed_out, true)
  assert.deepEqual(await readdir(directory), [])
  assert.equal(await actor('/v1/tools', session.access), null)
})
