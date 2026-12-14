import type { Env, Actor } from './shared.js'
import { digest } from './shared.js'
import { authenticate } from './auth/index.js'

export async function identify(req: Request, env: Env) {
  const token = /^Bearer (bxb_[a-f0-9]{64})$/i.exec(req.headers.get('authorization') ?? '')?.[1]
  if (!token) return authenticate(req, env)
  if (!/^\/(mcp$|v1\/)/.test(new URL(req.url).pathname)) return null
  // Operator-issued integration credentials are bound to one member, tenant and resource.
  const audience = new URL(req.url).pathname === '/mcp' ? 'mcp' : 'v1'
  const row = await env.DB.prepare(
    `SELECT k.id apiKeyId,k.org_id orgId,k.user_id userId,u.email,u.locale,m.role,k.scopes
 FROM api_keys k JOIN memberships m ON m.org_id=k.org_id AND m.user_id=k.user_id JOIN users u ON u.id=k.user_id
 WHERE k.hash=? AND m.active=1 AND k.revoked_at IS NULL AND k.expires_at>?`,
  )
    .bind(await digest(audience + ':' + token), new Date().toISOString())
    .first<Omit<Actor, 'scopes'> & { scopes: string }>()
  return row ? { ...row, scopes: JSON.parse(row.scopes) as string[] } : null
}
