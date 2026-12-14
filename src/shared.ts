import type { z } from 'zod'
export type Actor = {
  orgId: string
  userId: string
  role: 'owner' | 'admin' | 'lead' | 'member' | 'viewer'
  email: string
  locale: 'vi' | 'en'
  scopes: string[]
  traceId?: string
}
export interface Env {
  DB: D1Database
  FILES: R2Bucket
  PUBLIC_URL: string
  AUTH_SECRET: string
  OWNER_EMAIL?: string
  GOOGLE_CLIENT_ID?: string
  GOOGLE_CLIENT_SECRET?: string
  GITHUB_CLIENT_ID?: string
  GITHUB_CLIENT_SECRET?: string
  EMAIL_FROM?: string
  EMAIL?: { send(message: { to: string; from: string; subject: string; text: string }): Promise<unknown> }
  EMAIL_TRANSPORT?: (to: string, subject: string, body: string) => Promise<void>
  DEWEE_DESTINATIONS?: string
}
export type Tool = {
  description: string
  input: z.ZodObject<any>
  scope: string
  feature: string
  write?: boolean
  run: (env: Env, actor: Actor, args: any) => Promise<any>
}
export class AppError extends Error {
  constructor(
    public code: string,
    message: string,
    public status = 400,
    public details?: unknown,
  ) {
    super(message)
  }
}
export async function digest(s: string) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('')
}
export async function isEnabled(env: Env, orgId: string, feature: string) {
  const v = await env.DB.prepare('SELECT enabled FROM feature_overrides WHERE org_id=? AND feature=?')
    .bind(orgId, feature)
    .first<number>('enabled')
  return v === null || v === 1
}
export function assertAdmin(actor: Actor) {
  if (!['owner', 'admin'].includes(actor.role))
    throw new AppError('FORBIDDEN', 'Organization administrator required', 403)
}
export async function mutate(
  env: Env,
  a: Actor,
  statements: D1PreparedStatement[],
  entity: string,
  ref: string,
  action: string,
  checkIndex = 0,
) {
  const db = env.DB
  const now = new Date().toISOString()
  const batch = [...statements]
  // A stale conditional UPDATE is a successful SQL statement. Force the whole batch to roll back.
  if (checkIndex >= 0)
    batch.splice(
      checkIndex + 1,
      0,
      db.prepare('INSERT INTO write_guard(ok) VALUES (CASE WHEN changes()>0 THEN 1 ELSE 0 END)'),
      db.prepare('DELETE FROM write_guard'),
    )
  batch.unshift(
    db
      .prepare(
        'INSERT INTO write_guard(ok) SELECT CASE WHEN EXISTS(SELECT 1 FROM memberships WHERE org_id=? AND user_id=? AND role=? AND active=1) THEN 1 ELSE 0 END',
      )
      .bind(a.orgId, a.userId, a.role),
    db.prepare('DELETE FROM write_guard'),
  )
  batch.push(
    db
      .prepare(
        'INSERT INTO audit_events(org_id,user_id,action,entity,ref,trace_id,created_at) VALUES(?,?,?,?,?,?,?)',
      )
      .bind(a.orgId, a.userId, action, entity, ref, a.traceId ?? null, now),
    db
      .prepare('INSERT INTO outbox(seq,org_id,event,created_at) VALUES(last_insert_rowid(),?,?,?)')
      .bind(a.orgId, action, now),
  )
  try {
    await db.batch(batch)
  } catch (e) {
    if (/CHECK constraint failed: ok|write_guard|UNIQUE constraint failed/i.test(String(e)))
      throw new AppError('VERSION_CONFLICT', 'Record changed or already exists. Refresh and retry.', 409)
    throw e
  }
}
