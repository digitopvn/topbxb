import { digest, type Actor, type Env } from '../shared.js'
import { acceptInvites } from '../members.js'
import { origin, provider, scopes } from './provider.js'

export type Organization = { id: string; name: string; role: Actor['role'] }

// The initial link requires a provider-verified address and an active membership or invitation.
// Once established, access is always resolved by immutable IDs.
export async function account(req: Request, env: Env) {
  const session = await provider(env).api.getSession({ headers: req.headers })
  if (!session?.user.emailVerified) return null
  const { id, email, name } = session.user
  await acceptInvites(env, email.toLowerCase(), name || email.split('@')[0])
  await env.DB.prepare(
    `INSERT OR IGNORE INTO auth_members(auth_id,user_id)
    SELECT ?,id FROM users WHERE email=?`,
  )
    .bind(id, email)
    .run()
  const { results } = await env.DB.prepare(
    `SELECT o.id, o.name, m.role
    FROM auth_members a JOIN memberships m ON m.user_id=a.user_id
    JOIN organizations o ON o.id=m.org_id WHERE a.auth_id=? AND m.active=1 ORDER BY o.name`,
  )
    .bind(id)
    .all<Organization>()
  return { id, email, sessionId: session.session.id, organizations: results }
}

const actorFields = `m.org_id AS orgId, m.user_id AS userId, m.role, u.email, u.locale`
const actorTables = `FROM auth_members a JOIN memberships m ON m.user_id=a.user_id
  JOIN users u ON u.id=a.user_id`

async function bearer(env: Env, token: string, resource: string): Promise<Actor | null> {
  const row = await env.DB.prepare(
    `WITH permitted AS (
    SELECT t.id, g.id AS consentId, t.userId, t.referenceId, t.scopes FROM oauthAccessToken t
    JOIN oauthClient c ON c.clientId=t.clientId AND COALESCE(c.disabled,0)=0
    JOIN oauthConsent g ON g.referenceId=t.referenceId AND g.userId=t.userId AND g.clientId=t.clientId
    LEFT JOIN oauthRefreshToken r ON r.id=t.refreshId
    LEFT JOIN "session" s ON s.id=t.sessionId AND s.userId=t.userId
    WHERE t.token=? AND t.revoked IS NULL AND t.confirmation IS NULL
      AND julianday(t.expiresAt)>julianday('now')
      AND json_array_length(t.resources)=1 AND json_extract(t.resources,'$[0]')=?
      AND EXISTS (SELECT 1 FROM json_each(g.resources) WHERE value=json_extract(t.resources,'$[0]'))
      AND NOT EXISTS (SELECT value FROM json_each(t.scopes) EXCEPT SELECT value FROM json_each(g.scopes))
      AND ((t.refreshId IS NOT NULL AND r.id IS NOT NULL AND r.revoked IS NULL)
        OR (t.refreshId IS NULL AND julianday(s.expiresAt)>julianday('now')))
  ) SELECT ${actorFields}, p.id AS oauthId, p.consentId, p.scopes ${actorTables}
    JOIN permitted p ON p.referenceId=m.org_id AND p.userId=a.auth_id WHERE m.active=1`,
  )
    .bind(await digest(token), resource)
    .first<Omit<Actor, 'scopes'> & { scopes: string }>()
  return row ? { ...row, scopes: JSON.parse(row.scopes) } : null
}

export async function authenticate(req: Request, env: Env): Promise<Actor | null> {
  const path = new URL(req.url).pathname
  const mcp = path === '/mcp' || path.startsWith('/mcp/')
  const authorization = req.headers.get('authorization')
  if (authorization !== null) {
    const token = /^Bearer ([\w.-]+)$/i.exec(authorization)?.[1]
    if (!token || (!mcp && !path.startsWith('/v1/'))) return null
    return bearer(env, token, origin(env) + (mcp ? '/mcp' : '/v1'))
  }
  if (mcp || !req.headers.has('cookie')) return null
  const session = await provider(env).api.getSession({ headers: req.headers })
  if (!session?.user.emailVerified) return null
  const row = await env.DB.prepare(
    `SELECT ${actorFields} ${actorTables}
    JOIN auth_organizations o ON o.org_id=m.org_id
    WHERE a.auth_id=? AND o.session_id=? AND m.active=1`,
  )
    .bind(session.user.id, session.session.id)
    .first<Omit<Actor, 'scopes'>>()
  return row ? { ...row, sessionId: session.session.id, scopes } : null
}
