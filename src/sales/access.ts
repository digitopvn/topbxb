import { z } from 'zod'
import { AppError, type Actor, type Env } from '../shared.js'
import { admin, denied, local, missing, visibility } from '../work/access.js'
import { invalid } from '../work/core.js'

export const kind = z.enum([
  'product',
  'voucher',
  'tier',
  'deal',
  'quote',
  'contract',
  'order',
  'document',
  'ticket',
  'survey',
])
type Kind = z.infer<typeof kind>
export const money = z.number().int().nonnegative()
export type Sale = {
  ref: string
  kind: Kind
  name: string
  customer_ref: string | null
  customer: string | null
  owner: string | null
  parent_ref: string | null
  status: string
  amount_vnd: number | null
  version: number
  archived: number
  details: string
  created_at: string
  updated_at: string
}
export const columns = `s.id ref,s.kind,s.name,s.status,s.amount_vnd,s.customer_id customer_ref,c.name customer,u.name owner,
  s.parent_id parent_ref,s.version,s.archived,s.created_at,s.updated_at`
export function source(a: Actor) {
  if (!admin(a) && a.role !== 'lead') denied(a)
  const v = visibility(a, 'customer', 'c', true)
  return {
    sql: `FROM sales_records s LEFT JOIN customers c ON c.org_id=s.org_id AND c.id=s.customer_id
      LEFT JOIN memberships om ON om.org_id=c.org_id AND om.user_id=c.owner_id AND om.active=1
      LEFT JOIN users u ON u.id=om.user_id
      WHERE s.org_id=? AND EXISTS (SELECT 1 FROM memberships m WHERE m.org_id=s.org_id
        AND m.user_id=? AND m.role=? AND m.active=1)
      AND NOT EXISTS (SELECT 1 FROM feature_overrides f WHERE f.org_id=s.org_id AND f.feature='sales' AND f.enabled=0)
      AND (s.customer_id IS NULL OR (c.archived=0 AND ${v.sql}))`,
    params: [a.orgId, a.userId, a.role, ...v.params],
  }
}

export async function find(e: Env, a: Actor, type: Kind, key: string, expected?: number, archived = false) {
  const from = source(a)
  const { results } = await e.DB.prepare(
    `SELECT ${columns},s.details ${from.sql} AND s.kind=? AND s.archived=? AND (s.id=? OR s.name=?)
     ORDER BY s.id=? DESC,s.id LIMIT 20`,
  )
    .bind(...from.params, type, +archived, key, key, key)
    .all<Sale>()
  const row = results[0]
  if (!row) missing(a)
  if (row.ref !== key && results.length > 1)
    throw new AppError('AMBIGUOUS_MATCH', local(a, 'Choose a record.', 'Hãy chọn một bản ghi.'), 409, {
      choices: results.map(({ ref, name, customer }) => ({ ref, name, customer })),
    })
  if (expected !== undefined && expected !== row.version)
    throw new AppError(
      'VERSION_CONFLICT',
      local(a, 'Refresh the record and retry.', 'Hãy tải lại bản ghi rồi thử lại.'),
      409,
    )
  return row
}

export function requireStatus(a: Actor, row: Sale, ...allowed: string[]) {
  if (!allowed.includes(row.status))
    invalid(a, 'Refresh the record and check its status.', 'Hãy tải lại và kiểm tra trạng thái bản ghi.')
}
