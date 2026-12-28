import { Hono, type Context as RequestContext } from 'hono'
import { downloadRoutes } from './automation/downloads.js'
import { bodyLimit } from 'hono/body-limit'
import { digest, AppError, type Env, type Actor } from './shared.js'
import { authRoutes } from './auth/index.js'
import { language, rememberLanguage } from './auth/page.js'
import { automationRoutes } from './automation/index.js'
import { personalRoutes } from './personal/index.js'
import { identify } from './access.js'
import { browserWorkAccess } from './work/browser-access.js'
import { visibleWorkRevision } from './work/access.js'
import { available, definition, failure, invoke, problem } from './catalog.js'
import { mcp } from './mcp.js'
import { reminderMcp } from './automation/reminder-mcp.js'
import { assetFile, workspace, type Start } from './ui/index.js'
import { missing } from './auth/views.js'
import { iconFile, manifest } from './ui/brand.js'
import { fontFile } from './ui/fonts.js'
import { skill } from './skill.js'
import { chatSignOut, webchat, webchatReady } from './webchat.js'

type Context = { Bindings: Env; Variables: { actor: Actor; trace: string; fixed?: boolean } }
export const app = new Hono<Context>()
app.use('*', async (c, next) => {
  const trace = crypto.randomUUID(),
    start = Date.now()
  c.set('trace', trace)
  await next()
  c.header('X-Trace-Id', trace)
  c.header('Server-Timing', 'app;dur=' + (Date.now() - start))
  const fixed = c.res.ok && c.get('fixed')
  c.header('Cache-Control', fixed ? 'public, max-age=31536000, immutable' : 'private, no-store')
  c.header('X-Content-Type-Options', 'nosniff')
  c.header('Referrer-Policy', 'strict-origin')
  c.header('X-Frame-Options', 'DENY')
  if (!['/llms.txt', '/skills/topbxb/SKILL.md'].includes(c.req.path))
    c.header('X-Robots-Tag', 'noindex, nofollow')
  const path = c.req.path
  const route =
    path.startsWith('/v1/tools/') && /^\/v1\/tools\/[a-z_]{1,52}$/.test(path)
      ? path
      : path.split('/').slice(0, 2).join('/').slice(0, 36)
  console.info(JSON.stringify({ trace, route, status: c.res.status, ms: Date.now() - start }))
})
// People get a page with a way back. Agents and scripts get the same error shape as every tool.
app.notFound((c) => {
  const forAgents = /^\/(v1|mcp|api|\.well-known)(\/|$)/.test(c.req.path)
  if (!forAgents && c.req.method === 'GET' && c.req.header('accept')?.includes('text/html'))
    return missing(c as never)
  return c.json(
    {
      error: {
        code: 'NOT_FOUND',
        message: 'No such address. Read /llms.txt for the entry points, or call GET /v1/tools for the catalog.',
      },
      trace_id: c.get('trace'),
    },
    404,
  )
})
app.onError((e, c) => {
  const err = problem(e)
  if (err.status >= 500)
    console.error(JSON.stringify({ trace: c.get('trace'), type: e.name, code: err.code }))
  return c.json(
    { error: failure(err), trace_id: c.get('trace') },
    err.status as 400,
  )
})
// Save the language before a sign-in redirect can drop the query string.
app.on('GET', ['/', '/app', '/login', '/organizations', '/connections'], async (c, next) => {
  rememberLanguage(c)
  await next()
})
app.get('/', (c) => c.redirect('/app'))
app.get('/health', async (c) => {
  await c.env.DB.prepare('SELECT id FROM organizations LIMIT 1').first()
  return c.json({ status: 'ok', version: '0.14.1' })
})
app.get('/robots.txt', (c) =>
  c.text('User-agent: *\nDisallow: /\nAllow: /llms.txt\nAllow: /skills/topbxb/SKILL.md\n'),
)
app.get('/llms.txt', (c) => {
  const base = new URL(c.env.PUBLIC_URL).origin
  const docs = 'https://github.com/digitopvn/topbxb/blob/main/docs/specs/'
  return c.text(
    [
      '# TOPBXB',
      '',
      '> Private workspace for one team’s tasks, customers, calendar, sales, internal finance and private reminders. Authenticate individually before reading or changing organization data. Nothing about an organization is public.',
      '',
      'Use ' + base + '/mcp with Streamable HTTP and personal OAuth. Call whoami and guide_find after login. Every error names its code and usually a next_step. Vietnamese and English are supported through Accept-Language.',
      '',
      '## Connect',
      '- [MCP resource metadata](' + base + '/.well-known/oauth-protected-resource/mcp): where OAuth starts',
      '- [Client setup](' + docs + 'agents.md): connect one person to one organization',
      '- [Sign-in and permissions](' + docs + 'auth.md): grants, scopes and how to disconnect',
      '',
      '## Work',
      '- [Agent guide](' + base + '/skills/topbxb/SKILL.md): the first call for each request, safe writes and reminders',
      '- [Automation](' + docs + 'automation.md): reminders, CSV files and events',
      '',
      '## For people',
      '- [Open the workspace](' + base + '/app): sign in with the invited email',
      '- [Guide with pictures](' + base + '/app#guide): how each page works, after signing in',
    ].join('\n'),
  )
})
app.get('/skills/topbxb/SKILL.md', (c) => c.text(skill))
app.get('/fonts/:version/:file', (c) => {
  const file = fontFile(c.req.param('version'), c.req.param('file'))
  if (!file) return c.notFound()
  c.set('fixed', true)
  return c.body(file, 200, { 'Content-Type': 'font/woff2' })
})
app.get('/icons/:version/:name', (c) => {
  const file = iconFile(c.req.param('version'), c.req.param('name'))
  if (!file) return c.notFound()
  c.set('fixed', true)
  return c.body(file.body, 200, { 'Content-Type': file.type })
})
app.get('/app.webmanifest', (c) =>
  c.body(JSON.stringify(manifest(language(c) === 'vi')), 200, {
    'Content-Type': 'application/manifest+json',
  }),
)
app.get('/assets/:version/:name', (c) => {
  const file = assetFile(c.req.param('version'), c.req.param('name'))
  if (!file) return c.notFound()
  // An older page can ask during a rollout. It gets the current file without a long cache.
  c.set('fixed', file.fixed)
  return c.body(file.body, 200, { 'Content-Type': file.type })
})
// Signing out also ends the person's Dewee identity session.
app.use('/logout', async (c, next) => {
  const revoke = await chatSignOut(c.req.raw, c.env)
  await next()
  if (revoke && c.res.status === 303)
    await revoke().catch(() => console.warn(JSON.stringify({ trace: c.get('trace'), code: 'WEBCHAT_REVOKE_FAILED' })))
})
app.route('/', authRoutes)
// The link itself is the credential, so this sits outside the signed-in routes.
app.route('/', downloadRoutes)
app.all('/api/dewee/*', (c) => {
  if (!webchatReady(c.env)) return c.notFound()
  if (c.req.method === 'POST' && c.req.header('origin') !== new URL(c.env.PUBLIC_URL).origin) return c.body(null, 403)
  return webchat(c.env)(c.req.raw)
})
for (const path of ['/v1/*', '/mcp', '/app'])
  app.use(path, async (c, next) => {
    const req = c.req.raw,
      origin = req.headers.get('origin')
    const publicOrigin = new URL(c.env.PUBLIC_URL).origin
    const interactive = c.req.path === '/app'
    // MCP never authenticates cookies. Native clients need a bearer challenge on their first POST.
    const isMcp = c.req.path === '/mcp'
    if (
      (origin !== null && origin !== publicOrigin) ||
      (!isMcp && req.method !== 'GET' && !req.headers.has('authorization') && !origin)
    )
      return c.body(null, 403)
    const actor = await identify(req, c.env)
    if (!actor) {
      if (interactive) return c.redirect('/organizations')
      const audience = isMcp ? '/mcp' : '/v1'
      c.header(
        'WWW-Authenticate',
        'Bearer resource_metadata="' +
          publicOrigin +
          '/.well-known/oauth-protected-resource' +
          audience +
          '"',
      )
      return c.json(
        { error: failure(new AppError('SIGN_IN_REQUIRED', 'Sign in to TOPBXB.', 401)), trace_id: c.get('trace') },
        401,
      )
    }
    if (
      !interactive &&
      !req.headers.has('authorization') &&
      (req.method !== 'GET' || req.headers.has('x-workspace')) &&
      req.headers.get('x-workspace') !== (await digest(actor.orgId + '/' + actor.userId))
    ) {
      throw new AppError('WORKSPACE_CHANGED', 'Reload the workspace before continuing.', 409)
    }
    const locale = interactive
      ? language(c, actor.locale)
      : c.req.query('lang') || req.headers.get('accept-language')?.slice(0, 2)
    if (locale === 'vi' || locale === 'en') actor.locale = locale
    c.set('actor', { ...actor, traceId: c.get('trace') })
    await next()
  })
app.route('/v1/personal', personalRoutes)
app.use('/mcp', bodyLimit({ maxSize: 1024 * 1024 }))
app.all('/mcp', (c) => mcp(c.req.raw, c.env, c.get('actor')))
app.all('/mcp/reminders', (c) => reminderMcp(c.req.raw, c.env))
// Optional consistency check for registrations held by a browser tab. The stamp
// grants no access. The cookie, origin, workspace and record rules still apply.
async function browserCatalog(c: RequestContext<Context>, operation?: string) {
  const actor = c.get('actor')
  const marker = c.req.header('X-WebMCP')
  const changed = () => new AppError('WORKSPACE_CHANGED', 'Reload the current workspace.', 409)
  if (!actor.sessionId || c.req.header('Authorization') || !c.req.header('X-Workspace')) throw changed()
  // A dashboard spec is for an agent with its own renderer connection, and is
  // too large and time-stamped for the tab's paged, redacted results.
  const entries = (await available(c.env, actor)).filter(([name]) => name !== 'reports_dashboard')
  const stamp = await digest(
    JSON.stringify([
      'webmcp:1',
      actor.sessionId,
      actor.orgId,
      actor.userId,
      actor.role,
      [...actor.scopes].sort(),
      entries.map(([name, tool]) => [name, tool.scope, !!tool.write]),
    ]),
  )
  if (operation === undefined) {
    if (marker !== 'discover') throw changed()
    c.header('X-WebMCP', stamp)
  } else {
    if (marker !== stamp) throw changed()
    if (!entries.some(([name]) => name === operation))
      throw new AppError('FORBIDDEN', 'Refresh the available actions in this workspace.', 403)
  }
  return entries
}
app.get('/v1/tools', async (c) => {
  const entries =
    c.req.header('X-WebMCP') === undefined ? await available(c.env, c.get('actor')) : await browserCatalog(c)
  return c.json({ tools: entries.map(definition) })
})
app.use('/v1/tools/*', bodyLimit({ maxSize: 1024 * 1024 }))
app.post('/v1/tools/:name', async (c) => {
  const body = await c.req.json().catch(() => {
    throw new AppError('INVALID_INPUT', 'Expected a JSON object.')
  })
  const catalog = c.req.header('X-WebMCP') !== undefined ? await browserCatalog(c, c.req.param('name')) : null
  const data = await invoke(
    c.env,
    c.get('actor'),
    c.req.param('name'),
    body,
    c.req.header('idempotency-key'),
    c.req.query('dry_run') === 'true' ? (c.req.header('X-WebMCP') !== undefined ? 'receipt' : true) : false,
  )
  const actor = c.get('actor')
  if (catalog && c.req.param('name') === 'whoami' && c.req.query('dry_run') !== 'true')
    data.work_access = await browserWorkAccess(c.env, actor, catalog, data.can_start_first_project)
  if (
    c.req.param('name') === 'whoami' &&
    c.req.header('X-Work-Snapshot') === '1' &&
    !c.req.header('Authorization') &&
    actor.sessionId &&
    actor.scopes.includes('work:read')
  ) {
    c.header('X-Work-Snapshot', await visibleWorkRevision(c.env, actor))
  }
  return c.json({ data, trace_id: c.get('trace') })
})
app.get('/v1/me/today', async (c) =>
  c.json({ data: await invoke(c.env, c.get('actor'), 'my_day', {}), trace_id: c.get('trace') }),
)
app.use('/v1/:bucket/:id/content', async (c, next) => {
  if (c.req.header('X-WebMCP') !== undefined) {
    const operation =
      c.req.param('bucket') === 'exports'
        ? 'exports_create'
        : c.req.method === 'PUT'
          ? 'files_prepare_upload'
          : 'files_open'
    await browserCatalog(c, operation)
  }
  await next()
})
app.route('/v1', automationRoutes)

app.get('/app', async (c) => {
  const actor = c.get('actor')
  const workspaceId = await digest(actor.orgId + '/' + actor.userId)
  // Without this answer the page still loads and asks for it.
  const start = await Promise.all([
    invoke(c.env, actor, 'whoami', {}),
    invoke(c.env, actor, 'features_list', {}),
  ])
    .then(([person, flags]) => ({ person, flags }) as Start)
    .catch(() => null)
  const chat = webchatReady(c.env) ? '<meta name="dewee-chat" content="/api/dewee">' : ''
  return c.html(
    workspace(actor.locale, start).replace(
      '<head>',
      '<head><meta name="workspace" content="' + workspaceId + '">' + chat,
    ),
  )
})
