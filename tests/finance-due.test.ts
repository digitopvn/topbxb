import assert from 'node:assert/strict'
import { test } from 'node:test'
import { invoke } from '../src/catalog.js'
import { setup } from './fixtures.js'

const date = '2026-11-15'
const due_date = '2027-01-02'
const center_ref = 'Events'

async function ledger() {
  const { env, owner, member, other } = await setup()
  const call = (name: string, p: object = {}, a = owner) => invoke(env, a, name, p)
  await call('cost_centers_create', { name: center_ref })
  const bill = (number: string, amount: number, fields: object = {}) =>
    call('invoices_create', {
      number,
      date,
      due_date,
      center_ref,
      amount,
      direction: 'receivable',
      party: 'Studio',
      ...fields,
    })
  return { call, bill, env, owner, member, other }
}

test('Vietnam midnight changes the due queue. Net settlements and totals cover every page across months.', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2027-01-01T17:00:00Z') })
  const { call, bill, owner } = await ledger()
  const movement = (
    invoice_ref: string,
    direction: string,
    amount: number,
    expected_version: number,
    date = due_date,
  ) =>
    call('cash_record', {
      invoice_ref,
      direction,
      amount,
      expected_version,
      date,
      reference: `Private line ${invoice_ref}-${expected_version}`,
      note: 'Private note',
    })
  await bill('Old', 1000, { due_date: '2026-12-01' })
  await movement('Old', 'inflow', 1000, 1, '2026-12-05')
  await movement('Old', 'refund', 150, 2)
  await bill('B', 500, { direction: 'payable' })
  await bill('A', 400, { direction: 'payable' })
  await movement('A', 'expense', 100, 1)
  await movement('A', 'expense', 300, 2, '2027-01-03')
  await bill('Next', 120, { due_date: '2027-01-09' })
  await bill('Later', 10, { due_date: '2027-01-10' })
  await bill('Unissued', 10, { date: '2027-01-05', due_date: '2027-01-06' })
  await bill('Settled', 10)
  await movement('Settled', 'inflow', 10, 1)
  await bill('Void', 10)
  await call('invoices_void', {
    invoice_ref: 'Void',
    expected_version: 1,
    reason: 'Cancelled',
    date: due_date,
  })

  const one = await call('finance_due', { limit: 2 })
  const two = await call('finance_due', { limit: 2, cursor: one.next_cursor })
  assert.deepEqual([one.as_of, one.through, two.next_cursor], [due_date, '2027-01-09', null])
  for (const page of [one, two]) {
    assert.deepEqual([page.count, page.receivable, page.payable], [4, 270, 800])
    assert.doesNotMatch(JSON.stringify(page), /Private/)
  }
  assert.deepEqual(
    [...one.items, ...two.items].map((x) => [x.title, x.timing, x.paid, x.remaining]),
    [
      ['Old', 'overdue', 850, 150],
      ['A', 'today', 100, 300],
      ['B', 'today', 0, 500],
      ['Next', 'upcoming', 0, 120],
    ],
  )
  const en = await call('finance_due', {}, { ...owner, locale: 'en' })
  assert.notEqual(one.summary, en.summary)
  assert.notEqual(one.items[0].next_step, en.items[0].next_step)
  t.mock.timers.tick(86_400_000)
  await assert.rejects(call('finance_due', { cursor: one.next_cursor }), { code: 'INVALID_CURSOR' })
  const refreshed = await call('finance_due')
  assert.deepEqual([refreshed.receivable, refreshed.payable], [280, 500])
})

test('Restricted projects and vendors disappear from both balances and invoice details', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse(due_date) })
  const { env, owner, member, other, call, bill } = await ledger()
  await call('teams_create', { name: 'Team' })
  await call('projects_create', { name: 'Launch', team_ref: 'Team' })
  await call('cost_centers_create', { name: 'Stage', project_ref: 'Launch' })
  await bill('Deposit', 450, { center_ref: 'Stage' })
  const customer = await call('customers_create', { name: 'Vendor group' })
  await call('vendors_create', { name: 'Venue', customer_ref: customer.ref, contact: 'Private contact' })
  await bill('Rental', 250, { direction: 'payable', vendor_ref: 'Venue' })

  await assert.rejects(call('finance_due', {}, member), { code: 'FORBIDDEN' })
  await assert.rejects(call('finance_due', {}, { ...owner, scopes: ['work:read'] }), { code: 'FORBIDDEN' })
  const empty = await call('finance_due', {}, other)
  assert.deepEqual([empty.count, empty.payable, empty.receivable, empty.items], [0, 0, 0, []])
  await env.DB.prepare("UPDATE memberships SET role='admin' WHERE org_id=? AND user_id=?")
    .bind(member.orgId, member.userId)
    .run()
  const admin = { ...member, role: 'admin' as const }
  const visible = await call('finance_due', { center_ref }, admin)
  assert.deepEqual([visible.count, visible.items[0].context, visible.payable], [1, 'Venue · Events', 250])
  assert.doesNotMatch(JSON.stringify(visible), /Private contact/)
  const project = await call('finance_due', { project_ref: 'Launch' }, admin)
  assert.deepEqual([project.count, project.receivable, project.payable], [1, 450, 0])
  await call('access_grant', {
    kind: 'customer',
    ref: customer.ref,
    subject_type: 'user',
    subject_ref: member.userId,
    effect: 'deny',
    expected_version: 1,
  })
  const hidden = await call('finance_due', {}, admin)
  assert.deepEqual([hidden.count, hidden.receivable, hidden.payable], [1, 450, 0])
  assert.doesNotMatch(JSON.stringify(hidden), /Rental|Venue/)
  await call('features_set', { feature: 'projects', enabled: false })
  assert.equal((await call('finance_due', {}, admin)).count, 0)
  await assert.rejects(call('finance_due', { center_ref: 'Stage' }, admin), { code: 'NOT_FOUND' })
  await call('features_set', { feature: 'finance', enabled: false })
  await assert.rejects(call('finance_due'), { code: 'FEATURE_DISABLED' })
})

test('An unsafe total cannot hide behind a small page. Filter by center to recover exact VND.', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse(due_date) })
  const { call, bill } = await ledger()
  await call('cost_centers_create', { name: 'Stage' })
  await bill('Maximum', Number.MAX_SAFE_INTEGER, { center_ref: 'Stage' })
  await bill('Installment', 1)
  await assert.rejects(call('finance_due', { limit: 1 }), { code: 'INVALID_INPUT' })
  assert.equal((await call('finance_due', { center_ref })).receivable, 1)
})
