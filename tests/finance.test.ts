import assert from 'node:assert/strict'
import { test } from 'node:test'
import { invoke, available } from '../src/catalog.js'
import { setup } from './fixtures.js'

const period = '2026-12'
const date = '2026-12-14'
const center_ref = 'Events'
const bill = {
  date,
  due_date: '2027-01-05',
  center_ref,
  party: 'Studio',
  direction: 'receivable',
  amount: 1_000,
  number: 'I-01',
}
const receipt = {
  date,
  direction: 'inflow',
  invoice_ref: bill.number,
  expected_version: 1,
  reference: 'Bank 01',
  amount: 600,
}
async function office() {
  const { env, owner, member, other } = await setup()
  const call = (name: string, input: object = {}, a = owner) => invoke(env, a, name, input)
  await call('cost_centers_create', { name: center_ref })
  return { call, env, member, owner, other }
}

test('Cash is counted once, invoice balances are historical and only a reconciled month closes', async () => {
  const { call, env } = await office()
  await call('invoices_create', bill)
  const first = await call('cash_record', { ...receipt, idempotency_key: 'bank line' })
  assert.equal((await call('cash_record', { ...receipt, idempotency_key: 'bank line' })).ref, first.ref)
  await assert.rejects(call('cash_record', { ...receipt, expected_version: 2, amount: 10 }), {
    code: 'VERSION_CONFLICT',
  })
  await assert.rejects(call('cash_record', { ...receipt, reference: 'new', amount: 10 }), {
    code: 'VERSION_CONFLICT',
  })
  await assert.rejects(call('cash_record', { ...receipt, reference: 'new', expected_version: 2 }), {
    code: 'INVALID_INPUT',
  })
  assert.equal((await call('finance_list', { kind: 'invoice' })).items[0].paid, 600)
  await call('cash_record', {
    ...receipt,
    direction: 'refund',
    reference: 'Reversal',
    amount: 100,
    expected_version: 2,
  })
  const dec = await call('finance_report', { period, statement_net: 490 })
  assert.deepEqual(
    [dec.inflow, dec.cash_in, dec.cash_out, dec.receivable, dec.difference],
    [500, 600, 100, 500, 10],
  )
  const close = { period, expected_version: 0, closed: true, statement_net: 500 }
  await assert.rejects(call('finance_period_set', { ...close, statement_net: 490 }), { code: 'INVALID_INPUT' })
  await call('finance_period_set', close)
  assert.equal((await call('finance_report', { period: '2026-11' })).locked_by_later, true)
  await assert.rejects(call('cash_record', { ...receipt, amount: 500, reference: 'new', expected_version: 3 }), {
    code: 'VERSION_CONFLICT',
  })
  await call('cash_record', { ...receipt, date: '2027-01-05', amount: 500, reference: 'new', expected_version: 3 })
  const closed = await call('finance_report', { period })
  assert.deepEqual([closed.reconciled, closed.closed, closed.receivable], [true, true, 500])
  assert.equal((await call('finance_report', { period: '2027-01' })).receivable, 0)
  await assert.rejects(call('finance_period_set', { period, expected_version: 1, closed: false }), {
    code: 'INVALID_INPUT',
  })
  await call('finance_period_set', {
    period,
    expected_version: 1,
    closed: false,
    reason: 'Verify previous statement',
  })
  assert.equal(
    await env.DB.prepare("SELECT count(*) n FROM audit_events WHERE action='cash_record'").first('n'),
    3,
  )
})

test('Approvals cover the whole request. Partial receipts cap supplier bills and keep versioned terms.', async () => {
  const { call, env, member } = await office()
  await env.DB.prepare("UPDATE memberships SET role='admin' WHERE user_id=?").bind(member.userId).run()
  const admin = { ...member, role: 'admin' as const }
  await call('vendors_create', { name: 'Studio', kind: 'partner', terms: 'Net 15' })
  await call('finance_policy_set', { threshold: 750 })
  const purchase_ref = 'PO-01'
  await call(
    'purchases_create',
    { number: purchase_ref, description: 'Staging', date, vendor_ref: 'Studio', center_ref, amount: 1_000 },
    admin,
  )
  await call('vendors_update', { vendor_ref: 'Studio', expected_version: 1, contact: 'Minh', terms: 'Net 30' })
  const update = { purchase_ref, expected_version: 1, action: 'approve' }
  await assert.rejects(call('purchases_update', update, admin), { code: 'OWNER_REQUIRED' })
  await assert.rejects(call('purchases_update', { ...update, action: 'receive' }), { code: 'INVALID_INPUT' })
  await call('purchases_update', update)
  await call('purchases_update', { ...update, expected_version: 2, action: 'order' })
  await assert.rejects(
    call('purchases_update', { ...update, expected_version: 3, action: 'receive', amount: 600 }),
    {
      code: 'INVALID_INPUT',
    },
  )
  await call('purchases_update', {
    ...update,
    expected_version: 3,
    action: 'receive',
    reference: 'Delivery A',
    amount: 600,
  })
  await assert.rejects(
    call('purchases_update', {
      ...update,
      expected_version: 4,
      action: 'receive',
      reference: 'Delivery A',
      amount: 200,
    }),
    { code: 'VERSION_CONFLICT' },
  )
  const payable = { ...bill, purchase_ref, direction: 'payable', amount: 400 }
  await call('invoices_create', payable)
  await assert.rejects(call('invoices_create', { ...payable, number: 'I-02' }), { code: 'VERSION_CONFLICT' })
  await call('cash_record', { ...receipt, direction: 'expense', amount: 300 })
  const dec = await call('finance_report', { period })
  assert.deepEqual([dec.committed, dec.expenses, dec.payable, dec.net], [700, 300, 100, -300])
  await call('purchases_update', { ...update, expected_version: 4, action: 'receive', reference: 'Delivery B' })
  const row = (await call('finance_list', { kind: 'purchase' })).items[0]
  assert.deepEqual([row.status, row.terms, row.received, row.history.length], ['received', 'Net 15', 1_000, 4])
  await assert.rejects(call('purchases_update', { ...update, expected_version: 5, action: 'cancel' }), {
    code: 'INVALID_INPUT',
  })
})

test('One cash movement splits exactly across centers, and revoked project access hides the entire entry', async () => {
  const { call, env, owner, member, other } = await office()
  await call('teams_create', { name: 'Team' })
  const project = await call('projects_create', { name: 'Fair', team_ref: 'Team' })
  await call('cost_centers_create', { name: 'Stage', project_ref: project.ref })
  const budget = { period, center_ref, budget: 700, planned_inflow: 800 }
  await call('budgets_set', budget)
  await assert.rejects(call('budgets_set', budget), { code: 'VERSION_CONFLICT' })
  await call('budgets_set', { ...budget, expected_version: 1, budget: 900 })
  const split = {
    date,
    reference: 'Supplier',
    direction: 'expense',
    amount: 750,
    allocations: [
      { center_ref, amount: 500 },
      { center_ref: 'Stage', amount: 250 },
    ],
  }
  await assert.rejects(call('cash_record', { ...split, amount: 751 }), { code: 'INVALID_INPUT' })
  await assert.rejects(call('cash_record', { ...split, amount: 750.5 }), { code: 'INVALID_INPUT' })
  await call('cash_record', split)
  assert.equal((await call('finance_report', { period, center_ref })).remaining, 400)
  assert.equal((await call('finance_report', { period, project_ref: 'Fair' })).expenses, 250)
  assert.equal((await call('finance_report', { period })).expenses, 750)
  assert.equal((await call('finance_report', { period }, other)).expenses, 0)
  await assert.rejects(call('finance_report', {}, member), { code: 'FORBIDDEN' })
  await assert.rejects(call('finance_report', {}, { ...owner, scopes: ['work:read'] }), { code: 'FORBIDDEN' })
  assert.ok(!(await available(env, member)).some(([, t]) => t.feature === 'finance'))
  await call('features_set', { feature: 'projects', enabled: false })
  assert.equal((await call('finance_report', { period })).expenses, 0)
  assert.equal((await call('finance_list', { kind: 'cash' })).items.length, 0)
  await assert.rejects(
    call('finance_period_set', { period, expected_version: 0, closed: true, statement_net: 0 }),
    {
      code: 'VERSION_CONFLICT',
    },
  )
  await env.DB.prepare('UPDATE memberships SET active=0 WHERE user_id=?').bind(owner.userId).run()
  await assert.rejects(call('finance_report', { period }), { code: 'FORBIDDEN' })
})

test('Sales installments cannot overbill one order, even with concurrent requests', async () => {
  const { call } = await office()
  await call('customers_create', { name: 'Studio' })
  await call('products_create', { name: 'Service', price_vnd: 1_000 })
  await call('deals_create', { customer_ref: 'Studio', name: 'Concert', amount_vnd: 1_000 })
  await call('quotes_create', { deal_ref: 'Concert', name: 'Q', product_ref: 'Service' })
  await call('quotes_decide', { quote_ref: 'Q', expected_version: 1, status: 'accepted' })
  await call('contracts_create', { quote_ref: 'Q', name: 'Contract', terms: 'Net 15' })
  await call('contracts_sign', { contract_ref: 'Contract', expected_version: 1 })
  await call('orders_create', { contract_ref: 'Contract', name: 'O' })
  const installment = { ...bill, amount: 600, order_ref: 'O' }
  const results = await Promise.allSettled(
    ['A', 'B'].map((number) => call('invoices_create', { ...installment, number })),
  )
  assert.equal(results.filter((x) => x.status === 'fulfilled').length, 1)
  await call('invoices_create', { ...installment, amount: 400, number: 'C' })
  assert.equal((await call('finance_report', { period })).receivable, 1_000)
  await call('invoices_void', { invoice_ref: 'C', expected_version: 1, reason: 'Correction' })
  assert.equal((await call('finance_report', { period })).receivable, 600)
  const cancel = { order_ref: 'O', expected_version: 1, status: 'cancelled' }
  await assert.rejects(call('orders_update', cancel), { code: 'INVALID_INPUT' })
  await call('features_set', { feature: 'sales', enabled: false })
  assert.equal((await call('finance_report', { period })).receivable, 0)
  await assert.rejects(
    call('finance_period_set', { period, expected_version: 0, closed: true, statement_net: 0 }),
    {
      code: 'VERSION_CONFLICT',
    },
  )
  await call('features_set', { feature: 'sales', enabled: true })
  const active = (await call('finance_list', { kind: 'invoice' })).items.find(
    (item: { status: string }) => item.status === 'open',
  )
  await call('invoices_void', { invoice_ref: active.ref, expected_version: 1, reason: 'Cancelled order' })
  assert.equal((await call('orders_update', cancel)).status, 'cancelled')
})

test('A closed split expense is reversed once, with matching allocations in the new period', async () => {
  const { call } = await office()
  await call('cost_centers_create', { name: 'Studio' })
  const original = await call('cash_record', {
    date,
    direction: 'expense',
    amount: 700,
    reference: 'Expense',
    allocations: [
      { center_ref, amount: 425 },
      { center_ref: 'Studio', amount: 275 },
    ],
  })
  await call('finance_period_set', { period, expected_version: 0, closed: true, statement_net: -700 })
  const correction = {
    date: '2027-01-01',
    cash_ref: original.ref,
    expected_version: 1,
    direction: 'refund',
    amount: 700,
    note: 'Duplicate',
  }
  const attempts = await Promise.allSettled(
    ['R1', 'R2'].map((reference) => call('cash_record', { ...correction, reference })),
  )
  assert.equal(attempts.filter((x) => x.status === 'fulfilled').length, 1)
  assert.equal((await call('finance_report', { period })).expenses, 700)
  const report = await call('finance_report', { period: '2027-01', center_ref })
  assert.deepEqual([report.net, report.expenses, report.inflow, report.cash_in], [425, -425, 0, 425])
  const rows = await call('finance_list', { kind: 'cash', period: '2027-01' })
  assert.equal(rows.items[0].original_ref, original.ref)
})

test('A repeated name says so, while a stale version asks for a refresh', async () => {
  const { call } = await office()
  await assert.rejects(call('cost_centers_create', { name: center_ref }), {
    code: 'VERSION_CONFLICT',
    message: /số, tên hoặc mã này|already uses this/,
  })
  await call('finance_policy_set', { expected_version: 0, threshold: 5_000_000 })
  await assert.rejects(call('finance_policy_set', { expected_version: 0, threshold: 6_000_000 }), {
    code: 'VERSION_CONFLICT',
    message: /Tải lại|Refresh/,
  })
})
