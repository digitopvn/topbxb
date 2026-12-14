import { AppError, isEnabled, type Actor } from '../shared.js'
import { getVisibleEntity, local } from '../work/access.js'
import { ref, tool } from '../work/core.js'
import { source } from './access.js'
import { today } from './quotes.js'

type Bucket = { period: string; category: string; count: number; amount: number }
function safe(a: Actor, value: number | bigint) {
  const n = Number(value)
  if (!Number.isSafeInteger(n))
    throw new AppError(
      'TOTAL_TOO_LARGE',
      local(a, 'Select one customer to narrow the forecast.', 'Hãy chọn một khách hàng để thu hẹp dự báo.'),
    )
  return n
}
// Use exact integer arithmetic until rounding to the nearest whole đồng.
function round(a: Actor, sum: bigint, divisor: number) {
  const magnitude = sum < 0n ? -sum : sum
  return safe(a, (sum < 0n ? -1n : 1n) * ((magnitude + BigInt(Math.floor(divisor / 2))) / BigInt(divisor)))
}
function forecast(a: Actor, day: string, periods: string[], rows: Bucket[]) {
  for (const r of rows) safe(a, r.amount)
  const bucket = (key: string) => rows.find((r) => r.category === key)
  const monthly = periods.map((period) => {
    const events = rows.filter((r) => r.period === period)
    const value = (status: string) => events.find((r) => r.category === status)
    const fulfilled = value('fulfilled'),
      refunds = value('refunded')
    return {
      period,
      fulfilled: fulfilled?.count ?? 0,
      refunded: refunds?.count ?? 0,
      net_vnd: (fulfilled?.amount ?? 0) - (refunds?.amount ?? 0),
      won: value('won')?.count ?? 0,
      lost: value('lost')?.count ?? 0,
    }
  })
  const hasEvents = (m: (typeof monthly)[number]) => m.fulfilled + m.refunded > 0
  const mean = (start: number) => {
    const months = monthly.slice(start, start + 3)
    return months.every(hasEvents)
      ? round(
          a,
          months.reduce((n, m) => n + BigInt(m.net_vnd), 0n),
          3,
        )
      : null
  }
  const revenue = mean(1),
    previous = monthly[1],
    baseline = monthly[2]
  const actual = hasEvents(previous) ? previous.net_vnd : null
  const error = (value: number | null) =>
    value === null || actual === null ? null : safe(a, Math.abs(value - actual))
  const preceding = hasEvents(baseline) ? baseline.net_vnd : null
  const recent = monthly.slice(1, 4).map((m) => m.net_vnd)
  const won = monthly.slice(1).reduce((n, m) => n + m.won, 0)
  const lost = monthly.slice(1).reduce((n, m) => n + m.lost, 0),
    closed = won + lost
  const missing = bucket('undated')?.count ?? 0,
    overdue = bucket('overdue')?.count ?? 0
  const later = bucket('later')?.count ?? 0,
    eligible = bucket('due')?.count ?? 0
  const dated = overdue + eligible + later,
    due = bucket('due')?.amount ?? 0
  const sufficient = closed >= 5 && eligible > 0
  const signals: string[] = []
  if (missing || overdue)
    signals.push(
      local(
        a,
        'Set or revise close dates for open deals.',
        'Bổ sung hoặc cập nhật ngày chốt cho các cơ hội đang mở.',
      ),
    )
  if (!eligible && !missing && !overdue)
    signals.push(local(a, 'Add a deal due this month.', 'Thêm cơ hội dự kiến chốt trong tháng.'))
  if (closed < 5)
    signals.push(
      local(
        a,
        'Record at least five wins or losses over six complete months.',
        'Ghi nhận ít nhất năm cơ hội thắng hoặc mất trong sáu tháng trọn vẹn.',
      ),
    )
  if (revenue === null)
    signals.push(
      local(
        a,
        'Check fulfillment and refund records for each of the last three months.',
        'Kiểm tra đơn đã giao và hoàn tiền trong từng tháng của ba tháng trước.',
      ),
    )
  return {
    as_of: day,
    period: periods[0],
    timezone: 'Asia/Ho_Chi_Minh',
    method: 'monthly-v1',
    monthly,
    signals,
    assumptions: [
      local(
        a,
        'Dated deals due from today through month-end use the previous six months’ win rate.',
        'Cơ hội dự kiến chốt từ hôm nay đến cuối tháng được tính theo tỷ lệ thắng sáu tháng trước.',
      ),
      local(
        a,
        'Revenue uses the mean of three complete months of deliveries less refunds. The range is their observed minimum and maximum.',
        'Doanh thu lấy trung bình ba tháng trọn vẹn sau khi trừ hoàn tiền. Khoảng dự báo dùng mức thấp nhất và cao nhất đã ghi nhận.',
      ),
    ],
    opportunities: {
      open: dated + missing,
      dated,
      missing,
      overdue,
      later,
      eligible,
      eligible_vnd: due,
      won,
      lost,
      coverage: sufficient ? 'enough' : 'sparse',
      win_rate: closed ? won / closed : null,
      projected_won_vnd: sufficient ? round(a, BigInt(due) * BigInt(won), closed) : null,
      low_vnd: 0,
      high_vnd: due,
    },
    revenue: {
      actual_to_date_vnd: monthly[0].net_vnd,
      coverage: revenue === null ? 'sparse' : 'enough',
      projected_vnd: revenue,
      low_vnd: revenue === null ? null : Math.min(...recent),
      high_vnd: revenue === null ? null : Math.max(...recent),
    },
    comparison: {
      period: previous.period,
      actual_vnd: actual,
      baseline_period: baseline.period,
      baseline_vnd: preceding,
      projected_vnd: mean(2),
      baseline_error_vnd: error(preceding),
      projection_error_vnd: error(mean(2)),
    },
  }
}

export const salesForecast = tool(
  'insights',
  'Estimate this month’s dated opportunities and delivered revenue separately. See assumptions, data gaps and prior-month errors. Requires Sales.',
  { customer_ref: ref.optional() },
  false,
  async (e, a, p) => {
    if (!(await isEnabled(e, a.orgId, 'sales')))
      throw new AppError(
        'FEATURE_DISABLED',
        local(a, 'Enable Sales to see this forecast.', 'Bật Bán hàng để xem dự báo.'),
        403,
      )
    const from = source(a)
    const customer = p.customer_ref ? (await getVisibleEntity(e, a, 'customer', p.customer_ref, true)).id : null
    const day = today()
    const [y, m] = day.split('-').map(Number)
    const periods = Array.from({ length: 7 }, (_, i) =>
      new Date(Date.UTC(y, m - 1 - i, 1)).toISOString().slice(0, 7),
    )
    // Source each closed deal and order from its own history. Quotes and
    // contracts carry the same value and must never enter revenue again.
    const { results } = await e.DB.prepare(
      `WITH visible AS MATERIALIZED (
        SELECT s.org_id,s.id,s.kind,s.status,s.amount_vnd,json_extract(s.details,'$.expected_close_on') due
        ${from.sql} AND s.archived=0 AND s.kind IN ('order','deal') AND (? IS NULL OR s.customer_id=?)
        AND NOT EXISTS(SELECT 1 FROM feature_overrides WHERE org_id=s.org_id AND feature='insights' AND enabled=0)
      ), events AS (
        SELECT strftime('%Y-%m',h.created_at,'+7 hours') period,h.status category,v.amount_vnd
        FROM visible v JOIN sales_history h ON h.org_id=v.org_id AND h.record_id=v.id
        WHERE ((v.kind='order' AND h.status IN ('fulfilled','refunded')) OR
               (v.kind='deal' AND h.status IN ('won','lost')))
        AND date(h.created_at,'+7 hours') BETWEEN ? AND ?
        UNION ALL
        SELECT '',CASE WHEN due IS NULL THEN 'undated' WHEN due<? THEN 'overdue'
          WHEN substr(due,1,7)=? THEN 'due' ELSE 'later' END,amount_vnd
        FROM visible WHERE kind='deal' AND status IN ('open','qualified','proposal')
      ) SELECT period,category,count(*) count,total(amount_vnd) amount FROM events GROUP BY period,category`,
    )
      .bind(...from.params, customer, customer, periods[6] + '-01', day, day, periods[0])
      .all<Bucket>()
    return forecast(a, day, periods, results)
  },
)
