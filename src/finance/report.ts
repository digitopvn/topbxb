import { z } from 'zod'
import { type Actor, type Env, AppError } from '../shared.js'
import { getVisibleEntity, local } from '../work/access.js'
import { invalid, note, ref } from '../work/core.js'
import { check, conflict, finance, period, policy, query, resolve, save } from './core.js'

const month = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 7)
const signed = z.number().int()
// A close freezes these documents as well as cash. Never certify an incomplete ledger.
const complete = `NOT EXISTS(SELECT 1 FROM (
  SELECT substr(date,1,7) posted FROM finance_cash JOIN principal USING(org_id) WHERE id NOT IN (SELECT id FROM cash)
  UNION ALL SELECT substr(date,1,7) FROM finance_invoices JOIN principal USING(org_id) WHERE id NOT IN (SELECT id FROM invoices)
  UNION ALL SELECT substr(date,1,7) FROM finance_purchases JOIN principal USING(org_id) WHERE id NOT IN (SELECT id FROM purchases)
  UNION ALL SELECT period FROM finance_budgets JOIN principal USING(org_id) WHERE center_id NOT IN (SELECT id FROM centers)
) WHERE posted<=?)`
const actual = `CASE WHEN m.direction='inflow' OR (m.direction='refund' AND (i.direction='payable' OR m.original_direction='expense'))
  THEN m.amount ELSE -m.amount END`

// Use one snapshot. Recompute historical balances from dated movements instead
// of reusing today's paid field or today's purchase status.
const reportSql = `, target AS (SELECT ? month,? center,? project),
  selected AS (SELECT id FROM centers,target WHERE (center IS NULL OR id=center) AND (project IS NULL OR project_id=project)),
  plans AS (SELECT b.* FROM finance_budgets b JOIN principal USING(org_id),target WHERE b.period=month
    AND b.center_id IN (SELECT id FROM selected)
    AND b.version=(SELECT MAX(version) FROM finance_budgets x WHERE x.org_id=b.org_id AND x.center_id=b.center_id AND x.period=b.period)),
  moves AS (SELECT CASE WHEN m.direction='refund' THEN -x.amount ELSE x.amount END delta,
      CASE WHEN m.direction='refund' THEN COALESCE(i.direction='receivable',m.original_direction='inflow') ELSE m.direction='inflow' END income,
      CASE WHEN (${actual})>0 THEN x.amount ELSE -x.amount END movement
    FROM cash m JOIN finance_allocations x ON x.org_id=m.org_id AND x.cash_id=m.id
    LEFT JOIN invoices i ON i.id=m.invoice_id,target
    WHERE x.center_id IN (SELECT id FROM selected) AND substr(m.date,1,7)=month),
  bills AS (SELECT i.*,COALESCE((SELECT SUM(CASE WHEN m.direction='refund' THEN -m.amount ELSE m.amount END)
    FROM cash m WHERE m.invoice_id=i.id AND substr(m.date,1,7)<=month),0) settled
    FROM invoices i,target WHERE (i.void_date IS NULL OR substr(i.void_date,1,7)>month)
      AND substr(i.date,1,7)<=month AND i.center_id IN (SELECT id FROM selected)),
  voids AS (SELECT direction,amount FROM invoices,target WHERE substr(void_date,1,7)=month AND center_id IN (SELECT id FROM selected)),
  commitments AS (SELECT b.amount-COALESCE((SELECT SUM(settled) FROM bills WHERE purchase_id=b.id),0) due
    FROM purchases b,target WHERE b.center_id IN (SELECT id FROM selected)
    AND (SELECT status FROM finance_purchase_events h WHERE h.org_id=b.org_id AND h.purchase_id=b.id
      AND substr(h.date,1,7)<=month ORDER BY version DESC LIMIT 1) IN ('approved','ordered','partial','received'))
  SELECT ${policy} approval_threshold,
    COALESCE((SELECT version FROM finance_policy JOIN principal USING(org_id)),0) policy_version,
    COALESCE((SELECT closed FROM periods WHERE period=month),0) closed,
    EXISTS(SELECT 1 FROM periods WHERE period>month AND closed=1) locked_by_later,
    COALESCE((SELECT version FROM periods WHERE period=month),0) version,
    CASE WHEN project IS NULL AND center IS NULL AND ${complete}
      THEN (SELECT statement_net FROM periods WHERE period=month) END statement_net,
    (SELECT SUM(budget) FROM plans) budget,(SELECT SUM(planned_inflow) FROM plans) planned_inflow,
    (SELECT SUM(delta) FROM moves WHERE income) inflow,(SELECT SUM(delta) FROM moves WHERE NOT income) expenses,
    (SELECT SUM(movement) FROM moves WHERE movement>0) cash_in,(SELECT SUM(-movement) FROM moves WHERE movement<0) cash_out,
    (SELECT SUM(amount-settled) FROM bills WHERE direction='receivable') receivable,
    (SELECT SUM(amount-settled) FROM bills WHERE direction='payable') payable,
    (SELECT SUM(amount) FROM bills WHERE direction='receivable' AND substr(date,1,7)=month) billed_in,
    (SELECT SUM(amount) FROM bills WHERE direction='payable' AND substr(date,1,7)=month) billed_out,
    (SELECT SUM(amount) FROM voids WHERE direction='receivable') voided_in,
    (SELECT SUM(amount) FROM voids WHERE direction='payable') voided_out,
    (SELECT SUM(due) FROM commitments) committed
  FROM target,principal`

async function report(
  e: Env,
  a: Actor,
  date: string,
  center: string | null,
  project: string | null,
  statement?: number,
) {
  const row = await query(e, a, reportSql, date, center, project, date).first<Record<string, number | null>>()
  if (!row) throw new AppError('FORBIDDEN', local(a, 'Refresh your access.', 'Hãy tải lại quyền truy cập.'), 403)
  const totals = Object.fromEntries(Object.entries(row).map(([k, v]) => [k, v ?? 0]))
  const net = totals.inflow - totals.expenses
  const remaining = totals.budget - totals.expenses
  const statement_net = statement ?? row.statement_net
  const difference = statement_net === null ? null : net - statement_net
  const uncommitted = remaining - totals.committed
  if (![...Object.values(totals), net, remaining, uncommitted, difference ?? 0].every(Number.isSafeInteger))
    invalid(a, 'Totals exceed the exact VND range. Filter by center.', 'Tổng tiền quá lớn. Hãy lọc theo trung tâm.')
  return {
    ...totals,
    period: date,
    currency: 'VND',
    closed: !!totals.closed,
    locked_by_later: !!totals.locked_by_later,
    version: totals.version,
    net,
    remaining,
    uncommitted,
    statement_net,
    difference,
    reconciled: difference === null ? null : difference === 0,
  }
}

export const reportTools = {
  finance_report: finance(
    'Monthly VND plans, cash after refunds, unpaid commitments and invoice balances at month end. Compare with a signed net cash statement.',
    {
      period: period.optional(),
      center_ref: ref.optional(),
      project_ref: ref.optional(),
      statement_net: signed.optional(),
    },
    false,
    async (e, a, p) => {
      const center = p.center_ref ? await resolve(e, a, 'centers', p.center_ref) : null
      const project = p.project_ref ? await getVisibleEntity(e, a, 'project', p.project_ref, true) : null
      if (center && project && center.project_id !== project.id)
        invalid(a, 'Select a center in this project.', 'Chọn trung tâm thuộc dự án này.')
      return report(e, a, p.period ?? month(), center?.id ?? null, project?.id ?? null, p.statement_net)
    },
  ),
  finance_period_set: finance(
    'Owner only. Close a month against signed statement_net, or reopen it with a reason. Use version zero initially.',
    {
      period,
      closed: z.boolean(),
      expected_version: z.number().int().nonnegative(),
      statement_net: signed.optional(),
      reason: note.optional(),
    },
    true,
    async (e, a, p) => {
      if (a.role !== 'owner')
        throw new AppError(
          'FORBIDDEN',
          local(a, 'Only an owner can close or reopen a period.', 'Chỉ chủ tổ chức được chốt hoặc mở lại kỳ.'),
          403,
        )
      if (p.closed ? p.statement_net === undefined : !p.reason || p.statement_net !== undefined)
        invalid(
          a,
          'Supply net cash to close, or a reason to reopen.',
          'Nhập dòng tiền ròng để chốt hoặc lý do để mở lại.',
        )
      const snapshot = await report(e, a, p.period, null, null, p.statement_net)
      if (snapshot.locked_by_later)
        conflict(a, 'Reopen the latest closed month first.', 'Hãy mở lại tháng chốt gần nhất trước.')
      if (snapshot.version !== p.expected_version || snapshot.closed === p.closed)
        conflict(a, 'Refresh the period and check its status.', 'Tải lại kỳ và kiểm tra trạng thái.')
      if (p.closed && snapshot.difference !== 0)
        invalid(a, 'Reconcile the cash difference first.', 'Đối soát phần chênh lệch trước.')
      const checks = [check(e, a, `NOT EXISTS(SELECT 1 FROM periods WHERE period>? AND closed=1)`, p.period)]
      if (p.closed)
        checks.push(
          check(
            e,
            a,
            `${complete} AND ?=COALESCE((SELECT SUM(${actual}) FROM cash m
        LEFT JOIN invoices i ON i.id=m.invoice_id WHERE substr(m.date,1,7)=?),0)`,
            p.period,
            p.statement_net,
            p.period,
          ),
        )
      await save(
        e,
        a,
        p.closed ? 'finance_close' : 'finance_reopen',
        'finance_period',
        p.period,
        [
          e.DB.prepare(
            'INSERT INTO finance_periods(org_id,period,version,closed,statement_net,reason) VALUES(?,?,?,?,?,?)',
          ).bind(a.orgId, p.period, p.expected_version + 1, +p.closed, p.statement_net ?? null, p.reason ?? null),
        ],
        checks,
      )
      return { ref: p.period, version: p.expected_version + 1, closed: p.closed }
    },
  ),
}
