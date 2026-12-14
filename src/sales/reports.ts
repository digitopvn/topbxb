import { z } from 'zod'
import { type Actor, AppError } from '../shared.js'
import { getVisibleEntity, local } from '../work/access.js'
import { page, ref, tool } from '../work/core.js'
import { readHistory } from './history.js'
import { columns, find, kind, source } from './access.js'

const visible = `SELECT ${columns},json_extract(s.details,'$.rating') rating,
  json_extract(s.details,'$.expected_close_on') expected_close_on,
  json_extract(s.details,'$.renewal_on') renewal_on,
  json_extract(s.details,'$.expires_on') expires_on`
const stages = ['open', 'qualified', 'proposal', 'won', 'lost'] as const
type Stage = (typeof stages)[number]
type Summary = Record<`${Stage}_${'count' | 'vnd'}`, number> & {
  products: number
  open_deals: number
  quotes: number
  contracts: number
  orders: number
  open_tickets: number
  surveys: number
  pipeline_vnd: number
  revenue_vnd: number
  average_rating: number | null
  tier: string | null
}

const byStage = stages
  .map(
    (stage) => `
  count(*) FILTER (WHERE kind='deal' AND status='${stage}') ${stage}_count,
  total(amount_vnd) FILTER (WHERE kind='deal' AND status='${stage}') ${stage}_vnd`,
  )
  .join(',')
const cards = `SELECT
  count(*) FILTER (WHERE kind='product') products,
  count(*) FILTER (WHERE kind='deal' AND status NOT IN ('won','lost')) open_deals,
  count(*) FILTER (WHERE kind='quote') quotes,
  count(*) FILTER (WHERE kind='contract') contracts,
  count(*) FILTER (WHERE kind='order') orders,
  count(*) FILTER (WHERE kind='ticket' AND status<>'resolved') open_tickets,
  count(*) FILTER (WHERE kind='survey') surveys,
  avg(rating) FILTER (WHERE kind='survey') average_rating,
  total(amount_vnd) FILTER (WHERE kind='order' AND status='fulfilled') revenue_vnd,
  total(amount_vnd) FILTER (WHERE kind='deal' AND status NOT IN ('won','lost')) pipeline_vnd,
  ${byStage} FROM scoped`

function checked(a: Actor, value: number) {
  if (!Number.isSafeInteger(value))
    throw new AppError('TOTAL_TOO_LARGE', local(a, 'Choose a smaller set of sales.', 'Hãy chọn phạm vi nhỏ hơn.'))
  return value
}
export const reportTools = {
  sales_summary: tool(
    'sales',
    'See visible pipeline, fulfilled revenue, loyalty and service metrics. Customer filters apply to cards. Kind, status and search filter items.',
    {
      ...page,
      kind: kind.optional(),
      q: ref.optional(),
      status: ref.optional(),
      customer_ref: ref.optional(),
      archived: z.boolean().default(false),
    },
    false,
    async (e, a, p) => {
      const from = source(a)
      const customer = p.customer_ref ? (await getVisibleEntity(e, a, 'customer', p.customer_ref, true)).id : null
      const base = `WITH visible AS (${visible} ${from.sql} AND s.archived=?),
        scoped AS (SELECT * FROM visible WHERE ? IS NULL OR customer_ref=?)`
      const params = [...from.params, +p.archived, customer, customer]
      const totals = e.DB.prepare(
        `${base}, totals AS (${cards})
        SELECT totals.*, (SELECT name FROM visible WHERE kind='tier' AND amount_vnd<=totals.revenue_vnd
          ORDER BY amount_vnd DESC LIMIT 1) tier FROM totals`,
      ).bind(...params)
      const filter = `filtered AS (SELECT * FROM scoped WHERE (? IS NULL OR kind=?) AND (? IS NULL OR status=?)
        AND (instr(lower(name),lower(?))>0 OR instr(lower(customer),lower(?))>0))`
      const items = e.DB.prepare(
        `${base}, ${filter}
        SELECT * FROM filtered WHERE ? IS NULL OR
          (updated_at,ref)<(SELECT updated_at,ref FROM filtered WHERE ref=?)
        ORDER BY updated_at DESC,ref DESC LIMIT ?`,
      ).bind(
        ...params,
        p.kind ?? null,
        p.kind ?? null,
        p.status ?? null,
        p.status ?? null,
        p.q ?? '',
        p.q ?? '',
        p.cursor ?? null,
        p.cursor ?? null,
        p.limit + 1,
      )
      const [summary, rows] = await e.DB.batch([totals, items])
      const v = summary.results[0] as Summary
      const { products, open_deals, quotes, contracts, orders, open_tickets, surveys, average_rating } = v
      const pipeline = Object.fromEntries(
        stages.map((stage) => [stage, { count: v[`${stage}_count`], amount_vnd: checked(a, v[`${stage}_vnd`]) }]),
      )
      const list = rows.results.slice(0, p.limit) as { ref: string }[]
      return {
        items: list,
        next_cursor: rows.results.length > p.limit ? list.at(-1)?.ref : null,
        counts: { products, open_deals, quotes, contracts, orders, open_tickets, surveys },
        pipeline,
        pipeline_vnd: checked(a, v.pipeline_vnd),
        revenue_vnd: checked(a, v.revenue_vnd),
        loyalty_tier: customer && !p.archived ? v.tier : null,
        average_rating,
        summary: local(
          a,
          `${open_deals} open deals and ${open_tickets} open tickets.`,
          `${open_deals} cơ hội và ${open_tickets} yêu cầu hỗ trợ đang mở.`,
        ),
      }
    },
  ),
  sales_get: tool(
    'sales',
    'Read one record, including line items, terms, document text or recent ticket notes.',
    { kind, ref, archived: z.boolean().default(false) },
    false,
    async (e, a, p) => {
      const { details, ...row } = await find(e, a, p.kind, p.ref, undefined, p.archived)
      const history = await readHistory(e, a, row)
      return { ...row, ...JSON.parse(details), history }
    },
  ),
}
