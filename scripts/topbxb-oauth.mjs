import { spawn } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { once } from 'node:events'

const random = () => randomBytes(32).toString('base64url')
const hash = (value) => createHash('sha256').update(value).digest('base64url')
const directory = join(process.env.XDG_CONFIG_HOME || join(homedir(), '.config'), 'topbxb')
const file = (origin) => join(directory, hash(origin) + '.json')

async function stored(origin) {
  try {
    return JSON.parse(await readFile(file(origin), 'utf8'))
  } catch (error) {
    if (error.code === 'ENOENT') return null
    throw new Error('Unable to read the saved login. Run topbxb login again.')
  }
}

async function save(origin, client, token) {
  if (!token?.access_token || !Number.isFinite(token.expires_in) || token.expires_in <= 0)
    throw new Error('The server did not issue a valid login. Run topbxb login again.')
  await mkdir(directory, { recursive: true, mode: 0o700 })
  const temporary = file(origin) + '.' + random()
  await writeFile(
    temporary,
    JSON.stringify({
      client_id: client,
      access: token.access_token,
      refresh: token.refresh_token,
      expires: Date.now() + token.expires_in * 1000,
    }),
    { flag: 'wx', mode: 0o600 },
  )
  await rename(temporary, file(origin))
  return token.access_token
}

async function request(url, body, json = false) {
  const res = await fetch(url, {
    redirect: 'error',
    signal: AbortSignal.timeout(20_000),
    ...(body && { method: 'POST', body: json ? JSON.stringify(body) : new URLSearchParams(body) }),
    ...(json && { headers: { 'content-type': 'application/json' } }),
  })
  if (!res.ok) throw new Error(`OAuth request failed (HTTP ${res.status}). Run topbxb login again.`)
  return res.json().catch(() => null)
}

async function discover(origin) {
  const config = await request(origin + '/.well-known/oauth-authorization-server/api/auth')
  if (
    config.issuer !== origin + '/api/auth' ||
    ['authorization_endpoint', 'registration_endpoint', 'token_endpoint', 'revocation_endpoint'].some(
      (key) => new URL(config[key]).origin !== origin,
    )
  )
    throw new Error('The authorization server does not match TOPBXB_URL.')
  return config
}

function openBrowser(url, fail) {
  const program = { win32: 'rundll32', darwin: 'open' }[process.platform] ?? 'xdg-open'
  const args = process.platform === 'win32' ? ['url.dll,FileProtocolHandler', url] : [url]
  const child = spawn(program, args, { stdio: 'ignore' })
  const failed = () => fail(new Error('Cannot open your browser. On a headless machine, set TOPBXB_TOKEN.'))
  child.on('error', failed)
  child.on('exit', (code) => {
    if (code) failed()
  })
}

export async function login(origin, scope = 'work:read work:write events:read', navigate = openBrowser) {
  const config = await discover(origin)
  const state = random()
  const code_verifier = random()
  const resource = origin + '/v1'
  const server = createServer()
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const redirect_uri = `http://127.0.0.1:${server.address().port}/callback`
  let timer
  try {
    const { client_id } = await request(
      config.registration_endpoint,
      {
        client_name: 'TOPBXB CLI',
        token_endpoint_auth_method: 'none',
        redirect_uris: [redirect_uri],
        application_type: 'native',
        grant_types: ['authorization_code', 'refresh_token'],
        response_types: ['code'],
      },
      true,
    )
    const url = new URL(config.authorization_endpoint)
    url.search = new URLSearchParams({
      response_type: 'code',
      client_id,
      state,
      resource,
      redirect_uri,
      code_challenge: hash(code_verifier),
      code_challenge_method: 'S256',
      scope: [...new Set([...scope.trim().split(/\s+/), 'offline_access'])].join(' '),
    })
    const code = await new Promise((resolve, reject) => {
      timer = setTimeout(() => reject(new Error('Login timed out. Run topbxb login again.')), 300_000)
      server.on('request', (req, res) => {
        const callback = new URL(req.url, redirect_uri)
        const p = callback.searchParams
        res.setHeader('Cache-Control', 'no-store')
        if (
          req.method !== 'GET' ||
          callback.pathname !== '/callback' ||
          p.get('state') !== state ||
          p.get('iss') !== config.issuer
        )
          return res.writeHead(400).end('Invalid callback.')
        if (!p.get('code')) {
          res.end('No access granted. Return to your terminal.')
          return reject(new Error('Access declined.'))
        }
        res.end('Return to your terminal to check the result. You may close this window.')
        resolve(p.get('code'))
      })
      navigate(url.href, reject)
    })
    await save(
      origin,
      client_id,
      await request(config.token_endpoint, {
        grant_type: 'authorization_code',
        client_id,
        resource,
        redirect_uri,
        code_verifier,
        code,
      }),
    )
    return { signed_in: true }
  } finally {
    clearTimeout(timer)
    server.close()
    server.closeAllConnections()
  }
}

export async function accessToken(origin) {
  if (process.env.TOPBXB_TOKEN) return process.env.TOPBXB_TOKEN
  const session = await stored(origin)
  if (!session) throw new Error('Run topbxb login or set TOPBXB_TOKEN.')
  if (session.expires > Date.now() + (session.refresh ? 30_000 : 0)) return session.access
  if (!session.refresh)
    throw Object.assign(new Error('Your login expired. Run topbxb login again.'), { status: 3 })
  const config = await discover(origin)
  const token = await request(config.token_endpoint, {
    grant_type: 'refresh_token',
    client_id: session.client_id,
    refresh_token: session.refresh,
    resource: origin + '/v1',
  })
  return save(origin, session.client_id, token)
}

export async function logout(origin) {
  const session = await stored(origin)
  if (session) {
    const config = await discover(origin)
    await request(config.revocation_endpoint, {
      client_id: session.client_id,
      token: session.refresh || session.access,
      token_type_hint: session.refresh ? 'refresh_token' : 'access_token',
    })
    await rm(file(origin), { force: true })
  }
  return { signed_out: true, environment_token_present: Boolean(process.env.TOPBXB_TOKEN) }
}
