import type { Actor, Env } from './shared.js'

// Recheck live authority inside the same SQLite write transaction as the side effect.
export function guard(env: Env, a: Actor) {
  let tests = ['EXISTS(SELECT 1 FROM memberships WHERE org_id=? AND user_id=? AND role=? AND active=1)']
  const values = [a.orgId, a.userId, a.role]
  if (a.feature) {
    tests.push('NOT EXISTS(SELECT 1 FROM feature_overrides WHERE org_id=? AND feature=? AND enabled=0)')
    values.push(a.orgId, a.feature)
  }
  if (a.apiKeyId) {
    tests.push(
      "EXISTS(SELECT 1 FROM api_keys WHERE id=? AND org_id=? AND user_id=? AND revoked_at IS NULL AND julianday(expires_at)>julianday('now'))",
    )
    values.push(a.apiKeyId, a.orgId, a.userId)
  }
  if (a.sessionId) {
    tests.push(
      `EXISTS(SELECT 1 FROM auth_organizations o JOIN "session" s ON s.id=o.session_id WHERE s.id=? AND o.org_id=? AND julianday(s.expiresAt)>julianday('now'))`,
    )
    values.push(a.sessionId, a.orgId)
  }
  if (a.consentId && !a.oauthId) {
    // A background export belongs to an active MCP grant, across token rotation.
    tests.push(`EXISTS(SELECT 1 FROM oauthConsent g
      JOIN oauthClient c ON c.clientId=g.clientId AND COALESCE(c.disabled,0)=0
      JOIN auth_members am ON am.auth_id=g.userId
      JOIN oauthAccessToken t ON t.clientId=g.clientId AND t.userId=g.userId AND t.referenceId=g.referenceId
      LEFT JOIN oauthRefreshToken r ON r.id=t.refreshId LEFT JOIN "session" s ON s.id=t.sessionId
      WHERE g.id=? AND g.referenceId=? AND am.user_id=? AND t.revoked IS NULL
      AND json_extract(t.resources,'$[0]')=? AND EXISTS(SELECT 1 FROM json_each(t.scopes) WHERE value='org:admin')
      AND julianday(t.expiresAt)>julianday('now')
      AND ((r.id IS NOT NULL AND r.revoked IS NULL) OR (t.refreshId IS NULL AND julianday(s.expiresAt)>julianday('now'))))`)
    values.push(a.consentId, a.orgId, a.userId, env.PUBLIC_URL + '/mcp')
  }
  if (a.oauthId) {
    tests.push(
      `EXISTS(SELECT 1 FROM oauthAccessToken t JOIN oauthConsent g ON g.referenceId=t.referenceId AND g.userId=t.userId AND g.clientId=t.clientId JOIN oauthClient c ON c.clientId=t.clientId LEFT JOIN oauthRefreshToken r ON r.id=t.refreshId LEFT JOIN "session" s ON s.id=t.sessionId WHERE t.id=? AND t.referenceId=? AND t.revoked IS NULL AND COALESCE(c.disabled,0)=0 AND julianday(t.expiresAt)>julianday('now') AND ((t.refreshId IS NOT NULL AND r.id IS NOT NULL AND r.revoked IS NULL) OR (t.refreshId IS NULL AND julianday(s.expiresAt)>julianday('now'))))`,
    )
    values.push(a.oauthId, a.orgId)
  }
  return env.DB.prepare(
    'INSERT INTO write_guard(ok) SELECT CASE WHEN ' + tests.join(' AND ') + ' THEN 1 ELSE 0 END',
  ).bind(...values)
}
