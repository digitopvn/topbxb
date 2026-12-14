import { oauthProviderAuthServerMetadata } from '@better-auth/oauth-provider'
import { Hono } from 'hono'
import type { Env } from '../shared.js'
import { connections } from './connections.js'
import { signIn, select, signOut } from './hosted.js'
import { origin, provider, scopes } from './provider.js'

export { connectionTools } from './connections.js'
export { authenticate } from './identity.js'
export const authRoutes = new Hono<{ Bindings: Env }>()

for (const path of ['/login', '/organizations', '/consent', '/logout', '/connections']) {
  authRoutes.use(path, async (c, next) => {
    if (c.req.method === 'POST' && c.req.header('origin') !== origin(c.env)) return c.body(null, 403)
    c.header('Cache-Control', 'no-store')
    c.header('Referrer-Policy', 'strict-origin')
    await next()
  })
}
authRoutes.on(['GET', 'POST'], '/login', signIn)
authRoutes.on(['GET', 'POST'], ['/organizations', '/consent'], select)
authRoutes.on(['GET', 'POST'], '/connections', connections)
authRoutes.post('/logout', signOut)
for (const suffix of ['', '/mcp', '/v1']) {
  authRoutes.get('/.well-known/oauth-protected-resource' + suffix, (c) =>
    c.json(
      {
        resource: origin(c.env) + (suffix || '/mcp'),
        authorization_servers: [origin(c.env) + '/api/auth'],
        scopes_supported: scopes,
        bearer_methods_supported: ['header'],
      },
      200,
      { 'Access-Control-Allow-Origin': '*' },
    ),
  )
}
for (const suffix of ['', '/api/auth']) {
  authRoutes.get('/.well-known/oauth-authorization-server' + suffix, (c) =>
    oauthProviderAuthServerMetadata(provider(c.env))(c.req.raw),
  )
}

// Grant management, consent and login endpoints are private to the hosted forms.
authRoutes.get('/api/auth/oauth2/authorize', (c) => {
  const url = new URL(c.req.url)
  const params = url.searchParams
  if (
    !params.get('state') ||
    params.getAll('resource').length !== 1 ||
    !params.get('code_challenge') ||
    params.get('code_challenge_method') !== 'S256'
  )
    return c.json(
      { error: 'invalid_request', error_description: 'Include state, a single resource and S256 PKCE.' },
      400,
    )
  if (!params.get('scope')?.trim()) params.set('scope', 'work:read')
  return provider(c.env).handler(new Request(url, { headers: c.req.raw.headers }))
})
for (const method of ['token', 'register', 'introspect', 'revoke']) {
  authRoutes.post('/api/auth/oauth2/' + method, (c) => provider(c.env).handler(c.req.raw))
}
authRoutes.get('/api/auth/callback/:provider', (c) => {
  if (!['google', 'github'].includes(c.req.param('provider'))) return c.notFound()
  return provider(c.env).handler(c.req.raw)
})
