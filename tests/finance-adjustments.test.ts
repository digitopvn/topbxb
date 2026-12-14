import { test } from 'node:test'
import assert from 'node:assert/strict'
import { invoke } from '../src/catalog.js'
import { setup } from './fixtures.js'

test('Concurrent vendor updates cannot claim a version that was not read', async () => {
  const { env, owner } = await setup()
  const vendor = await invoke(env, owner, 'vendors_create', { name: 'Studio', terms: 'Net 15' })
  const update = (expected_version: number) =>
    invoke(env, owner, 'vendors_update', {
      vendor_ref: vendor.ref,
      expected_version,
      contact: null,
      terms: 'Terms ' + expected_version,
    })
  await assert.rejects(update(4), { code: 'VERSION_CONFLICT' })
  const [first, future] = await Promise.allSettled([update(1), update(2)])
  assert.equal(first.status, 'fulfilled')
  assert.equal(future.status, 'rejected')
  if (future.status === 'rejected') assert.equal(future.reason.code, 'VERSION_CONFLICT')
  const row = (await invoke(env, owner, 'finance_list', { kind: 'vendor' })).items[0]
  assert.deepEqual([row.version, row.terms], [2, 'Terms 1'])
})

test('An open-month refund and dated void permit an order refund without changing a closed receivable', async () => {
  const { env, owner } = await setup()
  const call = (name: string, body: object) => invoke(env, owner, name, body)
  const date = '2026-11-12',
    period = '2026-11',
    next = '2026-12'
  await call('cost_centers_create', { name: 'Studio' })
  await call('customers_create', { name: 'Customer' })
  await call('products_create', { name: 'Day', price_vnd: 1_000 })
  await call('deals_create', { customer_ref: 'Customer', name: 'Meeting', amount_vnd: 1_000 })
  await call('quotes_create', { deal_ref: 'Meeting', name: 'Q1', product_ref: 'Day' })
  await call('quotes_decide', { quote_ref: 'Q1', expected_version: 1, status: 'accepted' })
  await call('contracts_create', { quote_ref: 'Q1', name: 'Contract', terms: 'Net 15' })
  await call('contracts_sign', { contract_ref: 'Contract', expected_version: 1 })
  await call('orders_create', { contract_ref: 'Contract', name: 'Order' })
  await call('orders_update', { order_ref: 'Order', expected_version: 1, status: 'fulfilled' })
  const original = {
    number: 'Invoice',
    party: 'Customer',
    direction: 'receivable',
    order_ref: 'Order',
    center_ref: 'Studio',
    date,
    due_date: '2026-11-27',
    amount: 1_000,
  }
  const invoice = await call('invoices_create', original)
  const cash = { invoice_ref: invoice.ref, amount: 1_000 }
  await call('cash_record', { ...cash, expected_version: 1, date, direction: 'inflow', reference: 'Paid' })
  await call('finance_period_set', { period, expected_version: 0, closed: true, statement_net: 1_000 })
  const closed = await call('finance_report', { period })
  await call('cash_record', {
    ...cash,
    expected_version: 2,
    date: '2026-12-04',
    direction: 'refund',
    reference: 'Returned',
  })
  const refund = { order_ref: 'Order', expected_version: 2, status: 'refunded' }
  await assert.rejects(call('orders_update', refund), { code: 'INVALID_INPUT' })
  const correction = { invoice_ref: invoice.ref, expected_version: 3, reason: 'Customer refund', date: '2026-12-05' }
  assert.equal((await call('finance_report', { period: next })).receivable, 1_000)
  await assert.rejects(call('invoices_void', { ...correction, date: '2026-12-03' }), { code: 'INVALID_INPUT' })
  await assert.rejects(call('invoices_void', { ...correction, expected_version: 2 }), { code: 'VERSION_CONFLICT' })
  await call('invoices_void', correction)
  await call('orders_update', refund)
  assert.deepEqual(await call('finance_report', { period }), closed)
  const changed = await call('finance_report', { period: next })
  assert.deepEqual([changed.receivable, changed.inflow, changed.net, changed.voided_in], [0, -1_000, -1_000, 1_000])
  const row = (await call('finance_list', { kind: 'invoice' })).items[0]
  assert.deepEqual([row.status, row.void_date, row.void_reason], ['void', correction.date, correction.reason])
  assert.equal(
    await env.DB.prepare("SELECT count(*) n FROM audit_events WHERE action='invoices_void' AND ref=?")
      .bind(invoice.ref)
      .first('n'),
    1,
  )
})
