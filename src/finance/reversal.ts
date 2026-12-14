import type { Actor, Env } from '../shared.js'
import { invalid } from '../work/core.js'
import { authorizeAmount, check, conflict, resolve, save } from './core.js'

type Reversal = {
  cash_ref: string
  date: string
  reference: string
  amount: number
  note: string
  expected_version: number
}

export async function reverse(e: Env, a: Actor, p: Reversal) {
  const original = await resolve(e, a, 'cash', p.cash_ref)
  if (original.version !== p.expected_version || original.version !== 1)
    conflict(a, 'Check the original entry. It may already be reversed.', 'Kiểm tra giao dịch gốc. Có thể đã ghi đảo.')
  if (original.invoice_id || original.reversal_of || original.amount !== p.amount || p.date < original.date)
    invalid(
      a,
      'Reverse the full standalone amount on or after its original date.',
      'Ghi đảo đúng toàn bộ số tiền giao dịch độc lập từ ngày gốc trở đi.',
    )
  const checks = [check(e, a, 'EXISTS(SELECT 1 FROM cash WHERE id=? AND version=1)', original.id)]
  if (original.direction === 'inflow') await authorizeAmount(e, a, original.amount, checks)
  const id = crypto.randomUUID()
  // Keep the original, even in a closed month. The unique source reference
  // serializes concurrent corrections without editing historical allocations.
  await save(
    e,
    a,
    'cash_reverse',
    'cash',
    id,
    [
      e.DB.prepare(
        `INSERT INTO finance_cash(org_id,id,name,date,direction,amount,reversal_of,note)
      VALUES(?,?,?,?,'refund',?,?,?)`,
      ).bind(a.orgId, id, p.reference, p.date, p.amount, original.id, p.note),
      e.DB.prepare(
        `INSERT INTO finance_allocations(org_id,cash_id,center_id,amount)
      SELECT org_id,?,center_id,amount FROM finance_allocations WHERE org_id=? AND cash_id=?`,
      ).bind(id, a.orgId, original.id),
    ],
    checks,
    p.date,
  )
  return { ref: id, name: p.reference, version: 1, original_ref: original.id }
}
