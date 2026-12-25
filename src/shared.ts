import { guard } from './commit-policy.js'
import type { z } from 'zod'
export type Actor = {
  orgId: string
  userId: string
  role: 'owner' | 'admin' | 'lead' | 'member' | 'viewer'
  email: string
  locale: 'vi' | 'en'
  scopes: string[]
  traceId?: string
  sessionId?: string
  oauthId?: string
  consentId?: string
  apiKeyId?: string
  feature?: string
  // Only the authenticated MCP callback supplies this request-scoped, non-serializable offer.
  privateReminder?: () => unknown
  command?: { name: string; key: string; hash: string }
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
  DEWEE_GROUPS?: string
  DEWEE_REMINDER_ORIGIN?: string
  DEWEE_REMINDER_KEY?: string
  DEWEE_CCP_CHAT_URL?: string
  DEWEE_WEBCHAT_INTEGRATION_ID?: string
  DEWEE_WEBCHAT_INTEGRATION_SECRET?: string
  DEWEE_WEBCHAT_SECRET?: string
  DEWEE_IDENTITY_APP_ID?: string
  DEWEE_IDENTITY_ASSERTION_SECRET?: string
}
export type Tool = {
  description: string
  input: z.ZodObject<any>
  scope: string
  feature: string
  roles?: readonly Actor['role'][]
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
  batch.unshift(guard(env, a), db.prepare('DELETE FROM write_guard'))
  const cmd = a.command
  if (cmd)
    batch.unshift(
      db
        .prepare(
          'INSERT INTO commands(org_id,user_id,action,key_hash,digest,created_at,done,entity,ref) VALUES(?,?,?,?,?,?,?,?,?)',
        )
        .bind(a.orgId, a.userId, cmd.name, cmd.key, cmd.hash, now, +(cmd.name !== 'members_invite'), entity, ref),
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
    if (String(e).includes('customer_in_use'))
      throw new AppError(
        'CUSTOMER_IN_USE',
        a.locale === 'vi'
          ? 'Giữ hồ sơ này để đối soát giao dịch. Hãy chọn hồ sơ khác.'
          : 'Keep this customer for reconciliation. Select another record.',
        409,
      )
    if (/CHECK constraint failed: ok|write_guard|UNIQUE constraint failed/i.test(String(e)))
      throw new AppError(
        'VERSION_CONFLICT',
        // A repeated number or name cannot be fixed by reloading. Other unique keys mean someone was faster.
        /UNIQUE constraint failed:.*\.(name|reference|amount_vnd|receipt)\b/i.test(String(e))
          ? a.locale === 'vi'
            ? 'Đã có bản ghi dùng số, tên hoặc mã này. Hãy kiểm tra và dùng giá trị khác.'
            : 'A record already uses this number, name or code. Check it and use another value.'
          : a.locale === 'vi'
            ? 'Dữ liệu đã thay đổi. Tải lại rồi thử lại.'
            : 'This changed. Refresh and try again.',
        409,
      )
    throw e
  }
}
