import { z } from 'zod'
import { page, ref } from '../work/core.js'
import { finance, period, query } from './core.js'

const sources = {
  cost_center: `SELECT id ref,name,1 version,project_id project_ref,NULL period FROM centers`,
  vendor: `SELECT id ref,name,version,kind,customer_id customer_ref,contact,terms,NULL period FROM vendors`,
  budget: `SELECT b.center_id||':'||b.period ref,c.name,b.version,b.period,b.center_id center_ref,b.budget,b.planned_inflow,b.assumptions
    FROM finance_budgets b JOIN centers c ON c.org_id=b.org_id AND c.id=b.center_id
    WHERE b.version=(SELECT MAX(version) FROM finance_budgets x WHERE x.org_id=b.org_id AND x.center_id=b.center_id AND x.period=b.period)`,
  purchase: `SELECT b.id ref,b.name,b.version,b.date,substr(b.date,1,7) period,b.description,b.status,b.amount,b.received,
    b.vendor_id vendor_ref,v.name vendor,b.terms_version,t.terms,b.center_id center_ref,c.name center,
    (SELECT json_group_array(json_object('date',h.date,'reference',h.reference,'status',h.status,'version',h.version,'received',h.received))
      FROM finance_purchase_events h WHERE h.org_id=b.org_id AND h.purchase_id=b.id) history
    FROM purchases b JOIN centers c ON c.id=b.center_id JOIN vendors v ON v.id=b.vendor_id
    JOIN finance_terms t ON t.org_id=b.org_id AND t.vendor_id=b.vendor_id AND t.version=b.terms_version`,
  invoice: `SELECT i.id ref,i.name,i.version,i.date,substr(i.date,1,7) period,i.due_date,i.direction,i.party,i.amount,i.paid,
    CASE WHEN i.void_reason IS NOT NULL THEN 0 ELSE i.amount-i.paid END outstanding,
    CASE WHEN i.void_reason IS NOT NULL THEN 'void' WHEN i.paid=i.amount THEN 'paid' WHEN i.paid>0 THEN 'partial' ELSE 'open' END status,
    i.void_reason,i.void_date,i.vendor_id vendor_ref,i.purchase_id purchase_ref,i.order_id order_ref,i.center_id center_ref,c.name center
    FROM invoices i JOIN centers c ON c.id=i.center_id`,
  cash: `SELECT m.id ref,m.name,m.version,m.reversal_of original_ref,m.original_name,m.date,substr(m.date,1,7) period,m.direction,m.amount,m.note,
    m.invoice_id invoice_ref,i.name invoice, i.direction invoice_direction,
    CASE WHEN ? AND NOT EXISTS(SELECT 1 FROM feature_overrides WHERE org_id=m.org_id AND feature='files' AND enabled=0)
      AND EXISTS(SELECT 1 FROM files WHERE org_id=m.org_id AND id=m.file_id AND status='ready') THEN m.file_id END file_ref,
    (SELECT json_group_array(json_object('center_ref',x.center_id,'center',c.name,'amount',x.amount))
      FROM finance_allocations x JOIN centers c ON c.id=x.center_id WHERE x.org_id=m.org_id AND x.cash_id=m.id) allocations
    FROM cash m LEFT JOIN invoices i ON i.id=m.invoice_id`,
}

export const financeList = finance(
  'List authorized finance records with current versions. Filter by source month or search by name or document number.',
  {
    kind: z.enum(['cost_center', 'vendor', 'budget', 'purchase', 'invoice', 'cash']),
    period: period.optional(),
    q: ref.optional(),
    ...page,
  },
  false,
  async (e, a, p) => {
    const { results } = await query(
      e,
      a,
      `SELECT * FROM (${sources[p.kind]}) r WHERE ref>?
      AND (? IS NULL OR period IS NULL OR period=?) AND (instr(lower(name),lower(?))>0 OR ref=?)
      ORDER BY ref LIMIT ?`,
      ...(p.kind === 'cash' ? [+a.scopes.includes('work:read')] : []),
      p.cursor ?? '',
      p.period ?? null,
      p.period ?? null,
      p.q ?? '',
      p.q ?? '',
      p.limit + 1,
    ).all<Record<string, any>>()
    const items = results.slice(0, p.limit)
    for (const item of items) {
      if (item.allocations) item.allocations = JSON.parse(item.allocations)
      if (item.history) item.history = JSON.parse(item.history)
    }
    return { items, next_cursor: results.length > p.limit ? items.at(-1)?.ref : null }
  },
)
