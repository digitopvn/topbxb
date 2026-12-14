import { mutate, type Actor, type Env } from '../shared.js'
import { admin, denied, visibility } from '../work/access.js'
import type { Sale } from './access.js'
import { history } from './history.js'

// Recheck customer rights and every source version in the same statement as
// the mutation. A quote with several products only needs one SQL parameter.
function checks(a: Actor, customer: string | null, dependencies: Sale[]) {
  if (!customer && !admin(a)) denied(a)
  const v = visibility(a, 'customer', 'c', true)
  const sql = customer ? `EXISTS (SELECT 1 FROM customers c WHERE c.id=? AND c.archived=0 AND ${v.sql})` : '1'
  const params = customer ? [customer, ...v.params] : []
  if (!dependencies.length) return { sql, params }
  const versions = dependencies.map((r) => [r.ref, r.version])
  return {
    sql: `${sql} AND NOT EXISTS (
      SELECT 1 FROM json_each(?) d LEFT JOIN sales_records x
      ON x.org_id=? AND x.id=json_extract(d.value,'$[0]') AND x.version=json_extract(d.value,'$[1]')
      AND x.archived=0 AND (x.customer_id IS NULL OR x.customer_id=?)
      AND (x.kind<>'voucher' OR (x.status='active' AND
        coalesce(json_extract(x.details,'$.expires_on'),'9999-12-31')>=date('now','+7 hours')))
      WHERE x.id IS NULL)`,
    params: [...params, JSON.stringify(versions), a.orgId, customer],
  }
}
type Details = Record<string, unknown>
type NewSale = {
  kind: Sale['kind']
  name: string
  status: string
  amount?: number
  customer?: string
  parent?: Sale
  details?: Details
  dependencies?: Sale[]
}
export async function add(e: Env, a: Actor, action: string, data: NewSale) {
  const id = crypto.randomUUID()
  const customer = data.parent?.customer_ref ?? data.customer ?? null
  const deps = [...(data.dependencies ?? [])]
  if (data.parent) deps.push(data.parent)
  const check = checks(a, customer, deps)
  const stmt = e.DB.prepare(
    `INSERT INTO sales_records(org_id,id,kind,name,status,amount_vnd,customer_id,parent_id,details)
     SELECT ?,?,?,?,?,?,?,?,? WHERE ${check.sql}`,
  ).bind(
    a.orgId,
    id,
    data.kind,
    data.name,
    data.status,
    data.amount ?? null,
    customer,
    data.parent?.ref ?? null,
    JSON.stringify(data.details ?? {}),
    ...check.params,
  )
  await mutate(e, a, [stmt, history(e, a, id, 1, action, data.status)], data.kind, id, action)
  return {
    ref: id,
    name: data.name,
    kind: data.kind,
    status: data.status,
    amount_vnd: data.amount ?? null,
    version: 1,
  }
}

type Change = {
  status?: string
  amount?: number
  details?: Details
  archived?: boolean
  dependencies?: Sale[]
  note?: string
  after?: D1PreparedStatement[]
}
export async function change(e: Env, a: Actor, action: string, row: Sale, data: Change) {
  const check = checks(a, row.customer_ref, data.dependencies ?? [])
  const status = data.status ?? row.status
  const amount = data.amount ?? row.amount_vnd
  const archived = data.archived ?? !!row.archived
  const closing = row.kind === 'deal' && ['won', 'lost'].includes(status)
  const reversing = row.kind === 'order' && ['cancelled', 'refunded'].includes(status)
  const unbilled = reversing
    ? `AND NOT EXISTS (SELECT 1 FROM finance_invoices i WHERE i.org_id=sales_records.org_id
    AND i.order_id=sales_records.id AND i.void_reason IS NULL)`
    : ''
  const clear = closing
    ? `AND NOT EXISTS (SELECT 1 FROM sales_records q WHERE q.org_id=sales_records.org_id
    AND q.parent_id=sales_records.id AND q.kind='quote' AND q.status='pending')`
    : ''
  const stmt = e.DB.prepare(
    `UPDATE sales_records SET status=?,amount_vnd=?,archived=?,details=?,version=version+1,updated_at=?
     WHERE org_id=? AND id=? AND version=? AND ${check.sql} ${clear} ${unbilled}`,
  ).bind(
    status,
    amount,
    +archived,
    data.details ? JSON.stringify(data.details) : row.details,
    new Date().toISOString(),
    a.orgId,
    row.ref,
    row.version,
    ...check.params,
  )
  const entry = history(e, a, row.ref, row.version + 1, action, status, data.note)
  await mutate(e, a, [stmt, entry, ...(data.after ?? [])], row.kind, row.ref, action)
  return {
    ref: row.ref,
    name: row.name,
    kind: row.kind,
    version: row.version + 1,
    status,
    amount_vnd: amount,
    archived,
  }
}
