import assert from 'node:assert/strict'
import test from 'node:test'
import { invoke } from '../src/catalog.js'
import { setup } from './fixtures.js'

async function store() {
  const { env, owner, other, member } = await setup()
  const call = (name: string, body: object = {}, key?: string) => invoke(env, owner, name, body, key)
  const customer = await call('customers_create', { name: 'Sao Mai' })
  const product = await call('products_create', { name: 'Thiết kế', price_vnd: 650000 })
  const deal = await call('deals_create', { name: 'Hội nghị', customer_ref: 'Sao Mai', amount_vnd: 1500000 })
  return { env, owner, member, other, customer, product, deal, call }
}

test('Prices freeze on the quote. Fulfillment and a full refund update revenue and customer tier exactly once.', async () => {
  const { call, product, deal, customer } = await store()
  await call('products_create', { name: 'Video', price_vnd: 200000 })
  await call('loyalty_tiers_create', { name: 'Bạc', threshold_vnd: 500000 })
  await call('loyalty_tiers_create', { name: 'Vàng', threshold_vnd: 1000000 })
  await call('vouchers_create', { name: 'GALA', amount_vnd: 100000 })
  await call('deals_move', {
    deal_ref: deal.ref,
    stage: 'proposal',
    reason: 'Gửi bản dự thảo',
    expected_version: 1,
  })
  const p = {
    name: 'Báo giá',
    deal_ref: deal.ref,
    lines: [{ product_ref: 'Thiết kế', quantity: 2 }, { product_ref: 'Video' }],
    discount_vnd: 100000,
    voucher_ref: 'GALA',
  }
  const quote = await call('quotes_create', p, 'quote')
  assert.equal(quote.amount_vnd, 1300000)
  assert.equal((await call('quotes_create', p, 'quote')).ref, quote.ref)
  await assert.rejects(call('quotes_create', { ...p, discount_vnd: 1 }, 'quote'), { code: 'IDEMPOTENCY_CONFLICT' })
  await call('products_update', { product_ref: product.ref, expected_version: 1, price_vnd: 800000 })
  const snapshot = await call('sales_get', { kind: 'quote', ref: quote.ref })
  assert.equal(snapshot.lines[0].price_vnd, 650000)
  assert.equal(snapshot.subtotal_vnd, 1500000)
  await assert.rejects(call('deals_move', { deal_ref: deal.ref, stage: 'lost', expected_version: 2 }), {
    code: 'INVALID_INPUT',
  })
  const terms = { name: 'Hợp đồng', terms: 'Bàn giao video', quote_ref: quote.ref }
  await assert.rejects(call('contracts_create', terms), { code: 'INVALID_INPUT' })
  const pending = await call('sales_summary')
  assert.equal(pending.pipeline.proposal.amount_vnd, 1500000)
  await call('quotes_decide', { quote_ref: quote.ref, status: 'accepted', expected_version: 1 })
  const won = await call('sales_get', { kind: 'deal', ref: deal.ref })
  assert.equal(won.owner, 'owner')
  assert.deepEqual(
    won.history.map((v: { status: string }) => v.status),
    ['won', 'proposal', 'open'],
  )
  assert.equal(won.history[1].note, 'Gửi bản dự thảo')
  assert.equal((await call('sales_get', { kind: 'voucher', ref: 'GALA' })).status, 'redeemed')
  const contract = await call('contracts_create', terms)
  const orderArgs = { name: 'DH-1', contract_ref: contract.ref }
  await assert.rejects(call('orders_create', orderArgs), { code: 'INVALID_INPUT' })
  await call('contracts_sign', { contract_ref: contract.ref, expected_version: 1 })
  const order = await call('orders_create', orderArgs)
  const ticket = await call('tickets_create', {
    name: 'Delivery',
    customer_ref: customer.ref,
    order_ref: order.ref,
  })
  const linked = await call('sales_get', { kind: 'ticket', ref: ticket.ref })
  assert.equal(linked.order_ref, order.ref)
  const unrelated = await call('customers_create', { name: 'Khách hàng khác' })
  await assert.rejects(
    call('tickets_create', { name: 'Delivery', customer_ref: unrelated.ref, order_ref: order.ref }),
    { code: 'NOT_FOUND' },
  )
  await assert.rejects(call('orders_create', { ...orderArgs, name: 'DH-2' }), { code: 'VERSION_CONFLICT' })
  assert.equal((await call('sales_summary')).revenue_vnd, 0)
  const fulfill = { order_ref: order.ref, status: 'fulfilled', expected_version: 1 }
  await call('orders_update', fulfill, 'deliver')
  assert.equal((await call('orders_update', fulfill, 'deliver')).replayed, true)
  await assert.rejects(call('orders_update', fulfill), { code: 'VERSION_CONFLICT' })
  const sales = await call('sales_summary', { customer_ref: customer.ref, kind: 'order' })
  assert.equal(sales.items.length, 1)
  assert.equal(sales.revenue_vnd, 1300000)
  assert.equal(sales.pipeline_vnd, 0)
  assert.equal(sales.pipeline.won.count, 1)
  assert.equal(sales.loyalty_tier, 'Vàng')
  await call('orders_update', { order_ref: order.ref, status: 'refunded', expected_version: 2 })
  const after = await call('sales_summary', { customer_ref: customer.ref })
  assert.equal(after.loyalty_tier, null)
  assert.equal(after.revenue_vnd, 0)
})

test('Concurrent acceptance consumes one voucher and commits just one decision. Declines release the deal.', async () => {
  const { call, env, deal } = await store()
  const second = await call('deals_create', { name: 'Gala', customer_ref: 'Sao Mai', amount_vnd: 10 })
  await call('vouchers_create', { name: 'WELCOME', amount_vnd: 100 })
  const quote = { product_ref: 'Thiết kế', voucher_ref: 'WELCOME' }
  const a = await call('quotes_create', { ...quote, name: 'A', deal_ref: deal.ref })
  const b = await call('quotes_create', { ...quote, name: 'B', deal_ref: second.ref })
  const results = await Promise.allSettled(
    [a, b].map((row) =>
      call('quotes_decide', { quote_ref: row.ref, expected_version: 1, status: 'accepted' }, row.ref),
    ),
  )
  assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1)
  const loser = [a, b][results.findIndex((r) => r.status === 'rejected')]
  assert.equal((await call('sales_get', { kind: 'quote', ref: loser.ref })).status, 'pending')
  assert.equal((await call('sales_summary')).counts.open_deals, 1)
  const writes = await env.DB.prepare("SELECT COUNT(*) n FROM audit_events WHERE action='quotes_decide'").first(
    'n',
  )
  assert.equal(writes, 1)
  await call('quotes_decide', { quote_ref: loser.ref, status: 'declined', expected_version: 1 })
  await call('quotes_create', {
    name: 'C',
    deal_ref: loser.ref === a.ref ? deal.ref : second.ref,
    product_ref: 'Thiết kế',
  })
})

test('Reject invalid totals, expired vouchers, stale catalog edits and dangerous rounding. Allow catalog restoration.', async () => {
  const { call, deal, product } = await store()
  const quote = { name: 'A', deal_ref: deal.ref, product_ref: product.ref }
  for (const extra of [
    { quantity: 1.5 },
    { quantity: 0 },
    { quantity: Number.MAX_SAFE_INTEGER },
    { discount_vnd: 650001 },
    { discount_vnd: -1 },
  ])
    await assert.rejects(call('quotes_create', { ...quote, ...extra }), { code: 'INVALID_INPUT' })
  await assert.rejects(call('vouchers_create', { name: 'PAST', expires_on: '2000-01-01', amount_vnd: 200 }), {
    code: 'INVALID_INPUT',
  })
  const item = { kind: 'product', ref: product.ref }
  await call('sales_archive', { ...item, expected_version: 1 })
  await assert.rejects(call('quotes_create', quote), { code: 'NOT_FOUND' })
  await assert.rejects(call('sales_restore', { ...item, expected_version: 1 }), { code: 'VERSION_CONFLICT' })
  await call('sales_restore', { ...item, expected_version: 2 })
  assert.equal((await call('quotes_create', quote)).amount_vnd, 650000)
})

test('Ticket notes and satisfaction stay tied to a resolved case. An archived document can be restored.', async () => {
  const { call } = await store()
  const ticket = await call('tickets_create', { name: 'Mất đường dẫn', customer_ref: 'Sao Mai' })
  const answer = { ticket_ref: ticket.ref, rating: 5, comment: 'Đã nhận' }
  await assert.rejects(call('surveys_record', answer), { code: 'INVALID_INPUT' })
  await call('tickets_update', {
    ticket_ref: ticket.ref,
    expected_version: 1,
    status: 'in_progress',
    note: 'Đang kiểm tra',
  })
  await call('tickets_update', {
    ticket_ref: ticket.ref,
    expected_version: 2,
    status: 'resolved',
    note: 'Đã khôi phục',
  })
  assert.equal(
    (await call('sales_get', { kind: 'ticket', ref: ticket.ref })).history.filter(
      (h: { note: string | null }) => h.note,
    ).length,
    2,
  )
  await call('surveys_record', answer)
  await assert.rejects(call('surveys_record', answer), { code: 'VERSION_CONFLICT' })
  const stats = await call('sales_summary', { customer_ref: 'Sao Mai' })
  assert.equal(stats.counts.open_tickets, 0)
  assert.equal(stats.average_rating, 5)
  const doc = await call('documents_create', { customer_ref: 'Sao Mai', name: 'Tóm tắt', body: 'Phiên bản 1' })
  await call('documents_update', { document_ref: doc.ref, body: 'Nội dung mới', expected_version: 1 })
  await call('sales_archive', { kind: 'document', ref: doc.ref, expected_version: 2 })
  await assert.rejects(call('sales_get', { kind: 'document', ref: doc.ref }), { code: 'NOT_FOUND' })
  await call('sales_restore', { kind: 'document', ref: doc.ref, expected_version: 3 })
  assert.equal((await call('sales_get', { kind: 'document', ref: doc.ref })).body, 'Nội dung mới')
})
