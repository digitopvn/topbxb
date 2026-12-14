#!/usr/bin/env node
import { parseArgs } from 'node:util'
import { accessToken, login, logout } from './topbxb-oauth.mjs'

const help = `TOPBXB · manage your team's work
  topbxb login [--scope "work:read work:write events:read"]
  topbxb logout
  topbxb tools [--json]
  topbxb TOOL_NAME --help
  topbxb TOOL_NAME ['{"field":"value"}'] [--dry-run] [--idempotency-key KEY] [--json]

Set TOPBXB_URL to your server origin. Run login to open a browser, or set
TOPBXB_TOKEN for a non-interactive client. Request org:admin explicitly
with --scope for administrative tools. Logout revokes only the saved login.
If you decline offline access, run topbxb login again when your session expires.
Use --dry-run to validate inputs on the server without applying a change.`

const flags = ['help', 'json', 'dry-run']
const asJSON = process.argv.slice(2).includes('--json')
function output(data) {
  if (asJSON) console.log(JSON.stringify(data))
  else if (typeof data === 'string') console.log(data)
  else console.log(JSON.stringify(data, null, 2))
}

function usageError(message) {
  throw Object.assign(new Error(message), { code: 'USAGE', status: 2 })
}

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      ...Object.fromEntries(flags.map((key) => [key, { type: 'boolean' }])),
      scope: { type: 'string' },
      'idempotency-key': { type: 'string' },
    },
  })
  const [name, raw] = positionals
  if (!name || (values.help && ['login', 'logout', 'tools'].includes(name)))
    return output(asJSON ? { help } : help)
  if (positionals.length > 2 || !/^[a-z][a-z0-9_]*$/.test(name))
    usageError('Expected TOOL_NAME and optional JSON input.')
  const url = URL.parse(process.env.TOPBXB_URL || '')
  if (
    !url ||
    url.pathname !== '/' ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    (url.protocol !== 'https:' &&
      !(url.protocol === 'http:' && ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)))
  )
    usageError('Set TOPBXB_URL to your HTTPS origin or a local development origin.')
  const origin = url.origin
  if (values.scope && name !== 'login') usageError('--scope applies to login only.')
  if (['login', 'logout', 'tools'].includes(name) && (raw || values['dry-run'] || values['idempotency-key']))
    usageError('Input, --dry-run and --idempotency-key apply to tools only.')
  if (name === 'login') return output(await login(origin, values.scope))
  if (name === 'logout') return output(await logout(origin))

  const catalog = name === 'tools' || values.help
  const endpoint = new URL('/v1/tools' + (catalog ? '' : '/' + name), origin)
  const headers = new Headers()
  const options = { headers, redirect: 'error', signal: AbortSignal.timeout(60_000) }
  if (!catalog) {
    let input
    try {
      input = JSON.parse(raw ?? '{}')
    } catch {
      usageError('Provide a JSON object as the second argument.')
    }
    if (!input || typeof input !== 'object' || Array.isArray(input)) usageError('Expected a JSON object.')
    headers.set('Content-Type', 'application/json')
    if (values['dry-run']) endpoint.searchParams.set('dry_run', 'true')
    if (values['idempotency-key']) headers.set('Idempotency-Key', values['idempotency-key'])
    Object.assign(options, { method: 'POST', body: JSON.stringify(input) })
  }
  headers.set('Authorization', 'Bearer ' + (await accessToken(origin)))
  const response = await fetch(endpoint, options)
  const body = await response.json().catch(() => null)
  if (!response.ok || body?.error) {
    process.exitCode = response.status === 401 ? 3 : 1
    const result = body?.error ? body : { error: { code: 'HTTP_ERROR', message: `HTTP ${response.status}` } }
    if (response.status === 401 && !process.env.TOPBXB_TOKEN) result.error.message += ' Run topbxb login again.'
    console.error(asJSON ? JSON.stringify(result) : result.error.message)
    return
  }
  if (!body) throw new Error('Unexpected empty API response.')
  if (name === 'tools')
    return output(asJSON ? body : body.tools.map((t) => t.name + '  ' + t.description).join('\n'))
  if (values.help) {
    const tool = body.tools.find((t) => t.name === name)
    if (!tool) usageError('Tool unavailable. Use topbxb tools to see allowed operations.')
    return output(tool)
  }
  output(asJSON ? body : body.data)
}

main().catch((error) => {
  process.exitCode = error.status ?? 1
  const code = error.code === 'USAGE' ? error.code : 'CLI_ERROR'
  const message = error.code?.startsWith('ERR_PARSE_ARGS')
    ? 'Invalid arguments. Run topbxb --help.'
    : error.message
  console.error(asJSON ? JSON.stringify({ error: { code, message } }) : message)
})
