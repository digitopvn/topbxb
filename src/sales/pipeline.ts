import { z } from 'zod'
import { getVisibleEntity } from '../work/access.js'
import { invalid, note, ref, tool, version } from '../work/core.js'
import { add, change } from './records.js'
import { find, money, requireStatus } from './access.js'

export const pipelineTools = {
  deals_create: tool(
    'sales',
    'Open a customer deal with an estimated value in VND.',
    { customer_ref: ref, name: ref, amount_vnd: money, expected_close_on: z.iso.date().optional() },
    true,
    async (e, a, p) => {
      const customer = await getVisibleEntity(e, a, 'customer', p.customer_ref, true)
      return add(e, a, 'deals_create', {
        kind: 'deal',
        name: p.name,
        status: 'open',
        customer: customer.id,
        amount: p.amount_vnd,
        details: { expected_close_on: p.expected_close_on },
      })
    },
  ),
  deals_set_close_date: tool(
    'sales',
    'Set or reschedule the expected close date for an open deal.',
    { deal_ref: ref, ...version, expected_close_on: z.iso.date() },
    true,
    async (e, a, p) => {
      const deal = await find(e, a, 'deal', p.deal_ref, p.expected_version)
      requireStatus(a, deal, 'open', 'qualified', 'proposal')
      return change(e, a, 'deals_set_close_date', deal, {
        details: { ...JSON.parse(deal.details), expected_close_on: p.expected_close_on },
      })
    },
  ),
  deals_move: tool(
    'sales',
    'Advance an open deal. Decide any pending quote before closing it.',
    {
      deal_ref: ref,
      ...version,
      stage: z.enum(['qualified', 'proposal', 'won', 'lost']),
      reason: note.optional(),
    },
    true,
    async (e, a, p) => {
      const deal = await find(e, a, 'deal', p.deal_ref, p.expected_version)
      const allowed = {
        qualified: ['open'],
        proposal: ['open', 'qualified'],
        won: ['open', 'qualified', 'proposal'],
        lost: ['open', 'qualified', 'proposal'],
      }
      requireStatus(a, deal, ...allowed[p.stage])
      const closing = p.stage === 'won' || p.stage === 'lost'
      if (
        closing &&
        (await e.DB.prepare(
          "SELECT 1 FROM sales_records WHERE org_id=? AND parent_id=? AND kind='quote' AND status='pending'",
        )
          .bind(a.orgId, deal.ref)
          .first())
      )
        invalid(a, 'Decide the pending quote first.', 'Hãy xử lý báo giá đang chờ trước.')
      return change(e, a, 'deals_move', deal, { status: p.stage, note: p.reason })
    },
  ),
  contracts_create: tool(
    'sales',
    'Draft a contract using the total from an accepted quote.',
    { name: ref, quote_ref: ref, terms: note, renewal_on: z.iso.date().optional() },
    true,
    async (e, a, p) => {
      const quote = await find(e, a, 'quote', p.quote_ref)
      requireStatus(a, quote, 'accepted')
      return add(e, a, 'contracts_create', {
        kind: 'contract',
        name: p.name,
        status: 'draft',
        parent: quote,
        amount: quote.amount_vnd!,
        details: { terms: p.terms, renewal_on: p.renewal_on },
      })
    },
  ),
  contracts_sign: tool(
    'sales',
    'Record a signature already obtained outside TOPBXB. No signature request is sent.',
    { contract_ref: ref, ...version },
    true,
    async (e, a, p) => {
      const contract = await find(e, a, 'contract', p.contract_ref, p.expected_version)
      requireStatus(a, contract, 'draft')
      return change(e, a, 'contracts_sign', contract, {
        status: 'signed',
        details: { ...JSON.parse(contract.details), signed_at: new Date().toISOString() },
      })
    },
  ),
  orders_create: tool(
    'sales',
    'Open a fulfillment order for a signed contract. Use a unique order number as its name.',
    { contract_ref: ref, name: ref },
    true,
    async (e, a, p) => {
      const contract = await find(e, a, 'contract', p.contract_ref)
      requireStatus(a, contract, 'signed')
      return add(e, a, 'orders_create', {
        kind: 'order',
        name: p.name,
        status: 'pending',
        parent: contract,
        amount: contract.amount_vnd!,
      })
    },
  ),
  orders_update: tool(
    'sales',
    'Record fulfillment, cancellation or a full refund. This never moves funds.',
    { order_ref: ref, ...version, status: z.enum(['fulfilled', 'cancelled', 'refunded']) },
    true,
    async (e, a, p) => {
      const order = await find(e, a, 'order', p.order_ref, p.expected_version)
      requireStatus(a, order, p.status === 'refunded' ? 'fulfilled' : 'pending')
      if (
        p.status !== 'fulfilled' &&
        (await e.DB.prepare('SELECT 1 FROM finance_invoices WHERE org_id=? AND order_id=? AND void_reason IS NULL')
          .bind(a.orgId, order.ref)
          .first())
      )
        invalid(a, 'Ask finance to reconcile this order first.', 'Hãy nhờ kế toán đối soát đơn trước.')
      return change(e, a, 'orders_update', order, { status: p.status })
    },
  ),
}
