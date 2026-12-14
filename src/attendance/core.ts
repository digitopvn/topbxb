import { z } from 'zod'
import { AppError, type Actor, type Env, type Tool } from '../shared.js'
import { admin, local, member, missing } from '../work/access.js'
import { invalid, page, ref, tool } from '../work/core.js'

export const period = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/)
export const reportInput = {
  period: period.optional(),
  member_ref: ref.optional(),
  all_members: z.boolean().default(false),
  ...page,
}
export const canManage = (a: Actor) => admin(a) && a.scopes.includes('org:admin')
export function forbidden(a: Actor): never {
  throw new AppError(
    'FORBIDDEN',
    local(
      a,
      'Use your own records or sign in as an authorized administrator.',
      'Chỉ xem hồ sơ của mình hoặc đăng nhập với quyền quản trị.',
    ),
    403,
  )
}
export function stale(a: Actor): never {
  throw new AppError(
    'VERSION_CONFLICT',
    local(a, 'Refresh the entry and check its current version.', 'Hãy tải lại bản ghi và kiểm tra phiên bản hiện tại.'),
    409,
  )
}
export function operation<T extends z.ZodRawShape>(
  feature: 'attendance' | 'payroll',
  description: string,
  shape: T,
  scope: 'work:write' | 'work:read' | 'org:admin',
  run: (e: Env, a: Actor, p: z.infer<z.ZodObject<T>>) => Promise<any>,
): Tool {
  return {
    ...tool(feature, description, shape, scope !== 'work:read', async (e, a, p) => {
      const active = await e.DB.prepare(
        'SELECT 1 FROM memberships WHERE org_id=? AND user_id=? AND role=? AND active=1',
      )
        .bind(a.orgId, a.userId, a.role)
        .first()
      if (!active || !a.scopes.includes(scope) || (scope === 'org:admin' && !canManage(a))) forbidden(a)
      return run(e, a, p)
    }),
    scope,
  }
}

// Store exact UTC minutes. Both attendance and payroll use the same half-open Vietnam month.
export function windowFor(input?: string) {
  const label = input ?? new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 7)
  const first = new Date(label + '-01T00:00:00Z')
  const start = first.getTime() / 60000 - 420
  const end = first.setUTCMonth(first.getUTCMonth() + 1) / 60000 - 420
  return { period: label, start, end }
}

export function times(a: Actor, start_at: string, end_at: string) {
  const start = Date.parse(start_at) / 60000
  const end = Date.parse(end_at) / 60000
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start >= end)
    invalid(
      a,
      'Choose whole minutes and an end after the start.',
      'Chọn giờ tròn phút và giờ kết thúc sau giờ bắt đầu.',
    )
  return { start, end }
}

type History = 'attendance_current' | 'payroll_current'
export async function employee(e: Env, a: Actor, key?: string, all = false, history?: History) {
  if (all && key) invalid(a, 'Choose one person or all members.', 'Chọn một người hoặc tất cả thành viên.')
  if (all) {
    if (!canManage(a)) forbidden(a)
    return null
  }
  if (!key || ['me', 'tôi', a.userId].includes(key)) return a.userId
  if (!canManage(a)) forbidden(a)
  if (!history) return (await member(e, a, key)).id as string
  // Only managers settling existing records can resolve a former employee.
  const { results } = await query(
    e,
    a,
    `SELECT u.id ref,u.name FROM memberships m
    JOIN principal USING(org_id) JOIN users u ON u.id=m.user_id
    WHERE (u.id=? OR u.email=? COLLATE NOCASE OR u.name=? COLLATE NOCASE)
      AND (m.active=1 OR EXISTS(SELECT 1 FROM ${history} h WHERE h.org_id=m.org_id AND h.member_id=m.user_id
        AND NOT EXISTS(SELECT 1 FROM feature_overrides f WHERE f.org_id=m.org_id AND f.feature=? AND f.enabled=0)))
    ORDER BY u.id=? DESC,u.id LIMIT 20`,
    key,
    key,
    key,
    history === 'attendance_current' ? 'attendance' : 'payroll',
    key,
  ).all<{ ref: string; name: string }>()
  if (!results.length) missing(a)
  if (results.length > 1 && results[0].ref !== key)
    throw new AppError('AMBIGUOUS_MATCH', local(a, 'Choose an employee.', 'Chọn một nhân viên.'), 409, {
      choices: results,
    })
  return results[0].ref
}

export function query(e: Env, a: Actor, sql: string, ...params: unknown[]) {
  return e.DB.prepare(
    `WITH principal AS MATERIALIZED (
    SELECT org_id FROM memberships WHERE org_id=? AND user_id=? AND role=? AND active=1
      AND NOT EXISTS(SELECT 1 FROM feature_overrides WHERE org_id=? AND feature=? AND enabled=0)
  ) ${sql}`,
  ).bind(a.orgId, a.userId, a.role, a.orgId, a.feature ?? 'attendance', ...params)
}

export async function record<T extends { version: number }>(
  e: Env,
  a: Actor,
  table: History,
  id: string,
  version: number,
) {
  const row = await query(
    e,
    a,
    `SELECT r.* FROM ${table} r JOIN principal USING(org_id) WHERE id=? AND (? OR member_id=?)`,
    id,
    +canManage(a),
    a.userId,
  ).first<T>()
  if (!row) missing(a)
  if (row.version !== version) stale(a)
  return row
}

// The requester must always be active. Only the subject can be inactive, and
// only when a manager revises an existing shift or settles approved hours.
export function subjectExists(a: Actor, historical: boolean) {
  const active = historical && canManage(a) ? '' : ' AND active=1'
  return `EXISTS(SELECT 1 FROM memberships JOIN principal USING(org_id) WHERE user_id=?${active})`
}
