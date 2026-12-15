import { z } from 'zod'
import { AppError, mutate, type Actor, type Env, type Tool } from '../shared.js'
import { local, visibility, type Filter, type Kind, type Row } from './access.js'

export const ref = z.string().trim().min(1).max(200)
export const note = z.string().trim().min(1).max(4000)
export const version = { expected_version: z.number().int().positive() }
export const page = { limit: z.number().int().min(1).max(100).default(20), cursor: ref.optional() }
export const search = { ...page, q: ref.optional(), archived: z.boolean().default(false) }
export const timeZone = z.string().trim().max(80)
export const dueFields = {
  due_at: z.iso.datetime({ offset: true }).nullish(),
  due_date: z.iso.date().nullish(),
  timezone: timeZone.optional(),
}
export function tool<T extends z.ZodRawShape>(
  feature: string,
  description: string,
  shape: T,
  write: boolean,
  run: (env: Env, a: Actor, args: z.infer<z.ZodObject<T>>) => Promise<any>,
): Tool {
  return {
    feature,
    description,
    input: z.strictObject(shape),
    scope: write ? 'work:write' : 'work:read',
    write,
    run,
  }
}
export function invalid(a: Actor, en: string, vi: string): never {
  throw new AppError('INVALID_INPUT', local(a, en, vi), 400)
}
export function deadline(args: { due_at?: string | null; due_date?: string | null; timezone?: string }) {
  const timezone = args.timezone ?? 'Asia/Ho_Chi_Minh'
  try {
    new Intl.DateTimeFormat('en', { timeZone: timezone })
  } catch {
    throw new AppError('INVALID_TIMEZONE', 'Use an IANA time zone / Dùng múi giờ IANA.', 400)
  }
  if (
    (args.due_at && args.due_date) ||
    (args.due_at && !z.iso.datetime({ offset: true }).safeParse(args.due_at).success) ||
    (args.due_date && !z.iso.date().safeParse(args.due_date).success)
  ) {
    throw new AppError(
      'INVALID_DEADLINE',
      'Use one ISO timestamp or one date / Chọn một ngày hoặc thời điểm ISO.',
      400,
    )
  }
  return {
    due_at: args.due_at ? new Date(args.due_at).toISOString() : null,
    due_date: args.due_date ?? null,
    timezone,
  }
}

export function paginate<T extends { ref: string }>(rows: T[], args: { limit: number; cursor?: string }) {
  const start = args.cursor ? rows.findIndex((r) => r.ref === args.cursor) + 1 : 0
  if (args.cursor && !start)
    throw new AppError('INVALID_CURSOR', 'Refresh the list / Hãy tải lại danh sách.', 400)
  const items = rows.slice(start, start + args.limit)
  return { items, next_cursor: start + items.length < rows.length ? items.at(-1)?.ref : null }
}
export { normalize } from './access.js'

export function guardProject(a: Actor, id: string): Filter {
  const v = visibility(a, 'project', 'gp', true)
  return {
    sql: `EXISTS (SELECT 1 FROM projects gp WHERE gp.id=? AND gp.archived=0 AND ${v.sql})`,
    params: [id, ...v.params],
  }
}
export function guardTeam(a: Actor, id: string): Filter {
  return {
    sql: `EXISTS (SELECT 1 FROM teams gt WHERE gt.org_id=? AND gt.id=? AND gt.archived=0 AND
    (? IN ('owner','admin') OR (?='lead' AND EXISTS (SELECT 1 FROM team_members gm
      WHERE gm.org_id=gt.org_id AND gm.team_id=gt.id AND gm.user_id=?))))`,
    params: [a.orgId, id, a.role, a.role, a.userId],
  }
}
// Columns come exclusively from explicit server-side mappings. The first conditional
// statement owns the compare-and-swap, and mutate rolls the entire batch back on a miss.
export function create(env: Env, a: Actor, kind: Kind, fields: Row, guard?: Filter) {
  const keys = Object.keys(fields)
  return env.DB.prepare(
    `INSERT INTO ${kind}s (org_id,${keys.join(',')}) SELECT ?,${keys.map(() => '?').join(',')}
    WHERE EXISTS (SELECT 1 FROM memberships WHERE org_id=? AND user_id=? AND active=1 AND role=? AND role IN ('owner','admin','lead'))
    ${guard ? 'AND ' + guard.sql : ''}`,
  ).bind(a.orgId, ...Object.values(fields), a.orgId, a.userId, a.role, ...(guard?.params ?? []))
}
export function patch(
  env: Env,
  a: Actor,
  kind: Kind,
  id: string,
  expected: number,
  fields: Row,
  guard?: Filter,
) {
  const v = visibility(a, kind, 'w', true)
  const values = Object.entries(fields).filter(([, value]) => value !== undefined)
  return env.DB.prepare(
    `UPDATE ${kind}s AS w SET ${values.map(([key]) => key + '=?,').join('')}
    version=version+1,updated_at=? WHERE w.id=? AND w.version=? AND ${v.sql} ${guard ? ' AND ' + guard.sql : ''}`,
  ).bind(
    ...values.map(([, value]) => value),
    new Date().toISOString(),
    id,
    expected,
    ...v.params,
    ...(guard?.params ?? []),
  )
}
export async function commit(
  env: Env,
  a: Actor,
  batch: D1PreparedStatement[],
  kind: Kind,
  id: string,
  action: string,
) {
  try {
    await mutate(env, a, batch, kind, id, action)
  } catch (error) {
    const message = String(error)
    if (message.includes('work_cycle'))
      throw new AppError(
        'DEPENDENCY_CYCLE',
        local(a, 'This would create a cycle. Choose another task.', 'Đã tạo vòng lặp. Hãy chọn việc khác.'),
        409,
      )
    if (message.includes('UNIQUE constraint failed: contributions'))
      throw new AppError(
        'DUPLICATE_SOURCE',
        local(a, 'This update was already recorded.', 'Cập nhật này đã được ghi nhận.'),
        409,
      )
    if (message.includes('UNIQUE constraint failed: entity_links'))
      throw new AppError(
        'ALREADY_LINKED',
        local(a, 'This link already exists.', 'Liên kết này đã tồn tại.'),
        409,
      )
    throw error
  }
}
