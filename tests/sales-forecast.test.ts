import assert from 'node:assert/strict'
import test from 'node:test'
import { invoke } from '../src/catalog.js'
import { today } from '../src/sales/quotes.js'
import { setup } from './fixtures.js'

test('Forecast separates missing dates from real opportunities and respects visibility and both feature switches.', async () => {
  const { env, owner, member, other } = await setup()
  const call = (name: string, p: object = {}) => invoke(env, owner, name, p)
  const c = await call('customers_create', { name: 'Sao Mai' })
  const args = { customer_ref: c.ref, name: 'Gala', amount_vnd: 1800000 }
  const deal = await call('deals_create', args)
  const sparse = await call('sales_forecast')
  assert.equal(sparse.revenue.projected_vnd, null)
  assert.equal(sparse.opportunities.missing, 1)
  assert.equal(sparse.opportunities.projected_won_vnd, null)
  assert.ok(sparse.signals.length > 0)
  await call('deals_set_close_date', { deal_ref: deal.ref, expected_version: 1, expected_close_on: today() })
  const dated = await call('sales_forecast')
  assert.equal(dated.opportunities.eligible_vnd, 1800000)
  assert.equal(dated.opportunities.projected_won_vnd, null)
  assert.equal(dated.comparison.actual_vnd, null)
  assert.equal((await invoke(env, other, 'sales_forecast', {})).opportunities.open, 0)
  await assert.rejects(invoke(env, member, 'sales_forecast', {}), { code: 'FORBIDDEN' })
  await call('features_set', { feature: 'customers', enabled: false })
  assert.equal((await call('sales_forecast')).opportunities.open, 0)
  for (const feature of ['sales', 'insights']) {
    await call('features_set', { feature, enabled: false })
    await assert.rejects(call('sales_forecast'), { code: 'FEATURE_DISABLED' })
    await call('features_set', { feature, enabled: true })
  }
})

test('Revenue uses three complete months, holds out the previous month, counts refunds once, and excludes deal value.', async () => {
  const { env, owner } = await setup()
  const call = (name: string, p: object = {}) => invoke(env, owner, name, p)
  const c = await call('customers_create', { name: 'Sao Mai' })
  const customer_ref = c.ref
  const { monthly } = await call('sales_forecast')
  // Backdate only the in-memory history timestamps of real recorded transitions.
  async function move(ref: string, status: string, month: number) {
    const stamp = monthly[month].period + '-12T00:00:00Z'
    await env.DB.prepare('UPDATE sales_history SET created_at=? WHERE org_id=? AND record_id=? AND status=?')
      .bind(stamp, owner.orgId, ref, status)
      .run()
  }
  for (let i = 1; i <= 4; i++) {
    const name = 'Event ' + i
    const product = await call('products_create', { name, price_vnd: i * 100000 })
    const deal = await call('deals_create', { customer_ref, name, amount_vnd: 900000 })
    const quote = await call('quotes_create', { deal_ref: deal.ref, name, product_ref: product.ref })
    await call('quotes_decide', { quote_ref: quote.ref, status: 'accepted', expected_version: 1 })
    await move(deal.ref, 'won', i)
    const contract = await call('contracts_create', { quote_ref: quote.ref, name, terms: 'Two filming days' })
    await call('contracts_sign', { contract_ref: contract.ref, expected_version: 1 })
    const order = await call('orders_create', { contract_ref: contract.ref, name })
    await call('orders_update', { order_ref: order.ref, expected_version: 1, status: 'fulfilled' })
    await move(order.ref, 'fulfilled', i)
    if (i === 1) await call('orders_update', { order_ref: order.ref, expected_version: 2, status: 'refunded' })
  }
  const lost = await call('deals_create', { customer_ref, name: 'Cancelled', amount_vnd: 2000000 })
  await call('deals_move', { deal_ref: lost.ref, expected_version: 1, stage: 'lost', reason: 'Booking cancelled' })
  await move(lost.ref, 'lost', 3)
  await call('deals_create', { customer_ref, name: 'Open', expected_close_on: today(), amount_vnd: 1000000 })
  const f = await call('sales_forecast', { customer_ref })
  assert.equal(f.revenue.projected_vnd, 200000)
  assert.equal(f.revenue.actual_to_date_vnd, -100000)
  assert.deepEqual([f.revenue.low_vnd, f.revenue.high_vnd], [100000, 300000])
  assert.equal(f.opportunities.projected_won_vnd, 800000)
  assert.equal(f.comparison.baseline_vnd, 200000)
  assert.equal(f.comparison.projected_vnd, 300000)
  assert.equal(f.comparison.actual_vnd, 100000)
  assert.equal(f.comparison.projection_error_vnd, 200000)
  assert.equal(f.comparison.baseline_error_vnd, 100000)
  await call('deals_create', {
    customer_ref,
    name: 'Large',
    expected_close_on: today(),
    amount_vnd: Number.MAX_SAFE_INTEGER,
  })
  await assert.rejects(call('sales_forecast'), { code: 'TOTAL_TOO_LARGE' })
})
