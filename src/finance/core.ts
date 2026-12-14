import { z } from 'zod'
import { AppError, assertAdmin, mutate, type Actor, type Env, type Tool } from '../shared.js'
import { local, missing, visibility, type Row } from '../work/access.js'
import { tool } from '../work/core.js'

export const money = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER)
export const amount = money.positive()
export const period = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/)
export const threshold = 5_000_000
export const policy = `COALESCE((SELECT threshold FROM finance_policy WHERE org_id=(SELECT org_id FROM principal)),${threshold})`

export function finance<T extends z.ZodRawShape>(
  description: string,
  shape: T,
  write: boolean,
  run: (e: Env, a: Actor, p: z.infer<z.ZodObject<T>>) => Promise<any>,
): Tool {
  return {
    ...tool('finance', description, shape, write, async (e, a, p) => {
      assertAdmin(a)
      const active = await e.DB.prepare(
        'SELECT 1 FROM memberships WHERE org_id=? AND user_id=? AND role=? AND active=1',
      )
        .bind(a.orgId, a.userId, a.role)
        .first()
      if (!active || !a.scopes.includes('org:admin'))
        throw new AppError(
          'FORBIDDEN',
          local(
            a,
            'Reconnect with an active administrator account.',
            'Hãy kết nối lại bằng tài khoản quản trị đang hoạt động.',
          ),
          403,
        )
      return run(e, a, p)
    }),
    scope: 'org:admin',
  }
}

export function conflict(a: Actor, en: string, vi: string): never {
  throw new AppError('VERSION_CONFLICT', local(a, en, vi), 409)
}

// Materialize the same authorized sources for lists, reports and commit-time checks.
// A split transaction is private if even one allocation is no longer visible.
export function query(e: Env, a: Actor, sql: string, ...params: unknown[]) {
  const p = visibility(a, 'project', 'p', true)
  const c = visibility(a, 'customer', 'c', true)
  return e.DB.prepare(
    `WITH principal AS MATERIALIZED (
    SELECT org_id FROM memberships WHERE org_id=? AND user_id=? AND active=1 AND role=? AND role IN ('owner','admin')
    AND NOT EXISTS(SELECT 1 FROM feature_overrides WHERE org_id=? AND feature='finance' AND enabled=0)
  ), projects_live AS MATERIALIZED (SELECT p.id FROM projects p WHERE p.archived=0 AND ${p.sql}),
  customers_live AS MATERIALIZED (SELECT c.id FROM customers c WHERE c.archived=0 AND ${c.sql}),
  centers AS MATERIALIZED (SELECT f.* FROM finance_centers f JOIN principal USING(org_id)
    WHERE project_id IS NULL OR project_id IN (SELECT id FROM projects_live)),
  vendors AS MATERIALIZED (SELECT v.*,t.version,t.contact,t.terms FROM finance_vendors v JOIN principal USING(org_id)
    JOIN finance_terms t ON t.org_id=v.org_id AND t.vendor_id=v.id
    WHERE (v.customer_id IS NULL OR v.customer_id IN (SELECT id FROM customers_live))
    AND t.version=(SELECT MAX(version) FROM finance_terms WHERE org_id=v.org_id AND vendor_id=v.id)),
  orders_live AS MATERIALIZED (SELECT s.* FROM sales_records s JOIN principal USING(org_id)
    WHERE s.kind='order' AND s.archived=0 AND s.customer_id IN (SELECT id FROM customers_live)
    AND NOT EXISTS(SELECT 1 FROM feature_overrides WHERE org_id=s.org_id AND feature='sales' AND enabled=0)),
  purchases AS MATERIALIZED (SELECT b.* FROM finance_purchases b JOIN principal USING(org_id)
    WHERE center_id IN (SELECT id FROM centers) AND vendor_id IN (SELECT id FROM vendors)),
  invoices AS MATERIALIZED (SELECT i.* FROM finance_invoices i JOIN principal USING(org_id)
    WHERE center_id IN (SELECT id FROM centers) AND (vendor_id IS NULL OR vendor_id IN (SELECT id FROM vendors))
    AND (purchase_id IS NULL OR purchase_id IN (SELECT id FROM purchases))
    AND (order_id IS NULL OR order_id IN (SELECT id FROM orders_live))),
  cash AS MATERIALIZED (SELECT m.*,prior.direction original_direction,prior.name original_name,
    CASE WHEN EXISTS(SELECT 1 FROM finance_cash correction WHERE correction.org_id=m.org_id AND correction.reversal_of=m.id)
      THEN 2 ELSE 1 END version
    FROM finance_cash m JOIN principal USING(org_id)
    LEFT JOIN finance_cash prior ON prior.org_id=m.org_id AND prior.id=m.reversal_of
    WHERE (m.invoice_id IS NULL OR m.invoice_id IN (SELECT id FROM invoices))
    AND NOT EXISTS(SELECT 1 FROM finance_allocations x WHERE x.org_id=m.org_id AND x.cash_id=m.id
      AND x.center_id NOT IN (SELECT id FROM centers))),
  periods AS (SELECT x.* FROM finance_periods x JOIN principal USING(org_id)
    WHERE version=(SELECT MAX(version) FROM finance_periods WHERE org_id=x.org_id AND period=x.period))
  ${sql}`,
  ).bind(a.orgId, a.userId, a.role, a.orgId, ...p.params, ...c.params, ...params)
}

type Source = 'centers' | 'vendors' | 'orders_live' | 'purchases' | 'invoices' | 'cash'
export async function resolve(e: Env, a: Actor, source: Source, key: string) {
  const row = await query(
    e,
    a,
    `SELECT * FROM ${source} WHERE id=? OR name=? COLLATE NOCASE ORDER BY id=? DESC LIMIT 1`,
    key,
    key,
    key,
  ).first<Row>()
  return row ?? missing(a)
}

export function check(e: Env, a: Actor, test: string, ...values: unknown[]) {
  return query(e, a, `INSERT INTO write_guard(ok) SELECT CASE WHEN (${test}) THEN 1 ELSE 0 END`, ...values)
}

export async function save(
  e: Env,
  a: Actor,
  action: string,
  entity: string,
  id: string,
  statements: D1PreparedStatement[],
  checks: D1PreparedStatement[] = [],
  date?: string,
) {
  if (date) {
    // A later close also freezes earlier activity that contributed to that balance.
    const frozen = 'SELECT 1 FROM periods WHERE closed=1 AND period>=?'
    const month = date.slice(0, 7)
    if (await query(e, a, frozen, month).first())
      conflict(a, 'Reopen the closed period first.', 'Hãy mở lại kỳ đã chốt trước.')
    checks.push(check(e, a, `NOT EXISTS(${frozen})`, month))
  }
  await mutate(e, a, [...checks, ...statements], entity, id, action, checks.length)
}

export async function authorizeAmount(e: Env, a: Actor, value: number, checks: D1PreparedStatement[]) {
  if (a.role === 'owner') return
  if (!(await query(e, a, `SELECT 1 WHERE ?<=${policy}`, value).first()))
    throw new AppError(
      'OWNER_REQUIRED',
      local(a, 'This amount needs owner approval.', 'Khoản này cần chủ tổ chức duyệt.'),
      403,
    )
  checks.push(check(e, a, `?<=${policy}`, value))
}
