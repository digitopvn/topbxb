import { AppError } from '../shared.js'
import { getVisibleEntity, local } from '../work/access.js'
import { invalid, page, ref } from '../work/core.js'
import { finance, query, resolve } from './core.js'

type DueRow = {
  ref: string
  title: string
  context: string
  due_date: string
  direction: 'receivable' | 'payable'
  version: number
  amount: number
  paid: number
  remaining: number
  receivable: number
  payable: number
  count: number
  position: number
}

// The current paid field includes future-dated entries. Apply the same effective-date
// rule as the monthly report, with the Vietnam day as the cutoff for actual cash.
const dueSql = `, target AS (SELECT ? today,? through,? center,? project,? cursor),
  payments AS (
    SELECT invoice_id,SUM(CASE WHEN direction='refund' THEN -amount ELSE amount END) paid
    FROM cash,target WHERE invoice_id IS NOT NULL AND date<=today GROUP BY invoice_id
  ), balances AS (
    SELECT i.id ref,i.name title,COALESCE(v.name,buyer.name,i.party)||' · '||c.name context,
      i.due_date,i.direction,i.version,i.amount,COALESCE(m.paid,0) paid,i.amount-COALESCE(m.paid,0) remaining
    FROM invoices i JOIN centers c ON c.id=i.center_id
    LEFT JOIN payments m ON m.invoice_id=i.id
    LEFT JOIN vendors v ON v.id=i.vendor_id
    LEFT JOIN orders_live o ON o.id=i.order_id
    LEFT JOIN customers buyer ON buyer.org_id=o.org_id AND buyer.id=o.customer_id
    CROSS JOIN target
    WHERE i.date<=today AND i.due_date<=through AND (i.void_date IS NULL OR i.void_date>today)
      AND (center IS NULL OR c.id=center) AND (project IS NULL OR c.project_id=project)
  ), ranked AS (
    SELECT *,ROW_NUMBER() OVER (ORDER BY due_date,title,ref) position,COUNT(*) OVER () count,
      TOTAL(remaining) FILTER (WHERE direction='receivable') OVER () receivable,
      TOTAL(remaining) FILTER (WHERE direction='payable') OVER () payable
    FROM balances WHERE remaining>0
  )
  SELECT ranked.* FROM ranked,target
  WHERE cursor IS NULL OR position>(SELECT position FROM ranked WHERE ref=target.cursor)
  ORDER BY position LIMIT ?`

export const financeDue = finance(
  'Privately review overdue invoices and those due today or in the next seven days in Vietnam. Separate remaining receivables and payables in VND, after payments and refunds.',
  { ...page, center_ref: ref.optional(), project_ref: ref.optional() },
  false,
  async (e, a, p) => {
    const center = p.center_ref ? await resolve(e, a, 'centers', p.center_ref) : null
    const project = p.project_ref ? await getVisibleEntity(e, a, 'project', p.project_ref, true) : null
    if (center && project && center.project_id !== project.id)
      invalid(a, 'Select a center in this project.', 'Chọn trung tâm thuộc dự án này.')
    const now = Date.now() + 7 * 3600_000
    const as_of = new Date(now).toISOString().slice(0, 10)
    const through = new Date(now + 7 * 86_400_000).toISOString().slice(0, 10)
    const { results } = await query(
      e,
      a,
      dueSql,
      as_of,
      through,
      center?.id ?? null,
      project?.id ?? null,
      p.cursor ?? null,
      p.limit,
    ).all<DueRow>()
    if (p.cursor && !results.length)
      throw new AppError(
        'INVALID_CURSOR',
        local(a, 'Refresh the invoice list.', 'Tải lại danh sách chứng từ.'),
      )
    const { count = 0, receivable = 0, payable = 0 } = results[0] ?? {}
    if (![receivable, payable].every(Number.isSafeInteger))
      invalid(
        a,
        'Totals exceed the exact VND range. Filter by center.',
        'Tổng tiền quá lớn. Hãy lọc theo trung tâm.',
      )
    const money = new Intl.NumberFormat(local(a, 'en-GB', 'vi-VN'), { style: 'currency', currency: 'VND' })
    const items = results.map(({ position, count, receivable, payable, ...item }) => ({
      ...item,
      timing: item.due_date < as_of ? 'overdue' : item.due_date === as_of ? 'today' : 'upcoming',
      next_step:
        item.direction === 'payable'
          ? local(a, 'Check the bill against payment records.', 'Đối chiếu hóa đơn với các khoản đã chi.')
          : item.due_date > as_of
            ? local(a, 'Confirm the expected receipt date.', 'Xác nhận ngày dự kiến thu tiền.')
            : local(a, 'Check receipts before following up.', 'Đối chiếu tiền về trước khi nhắc khách.'),
    }))
    const last = results.at(-1)
    return {
      as_of,
      through,
      currency: 'VND',
      receivable,
      payable,
      count,
      items,
      next_cursor: last && last.position < count ? last.ref : null,
      summary: local(
        a,
        `Through ${through}, ${money.format(receivable)} to collect and ${money.format(payable)} to pay.`,
        `Đến hết ${through}, còn phải thu ${money.format(receivable)} và phải trả ${money.format(payable)}.`,
      ),
    }
  },
)
