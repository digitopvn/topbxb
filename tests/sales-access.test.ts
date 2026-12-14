import assert from 'node:assert/strict'
import test from 'node:test'
import { available, invoke } from '../src/catalog.js'
import { setup } from './fixtures.js'

test('Sales checks scope, organization, active role, customer denial and feature state on lists, details and writes.', async () => {
  const { env, owner, other, member } = await setup()
  const lead = { ...member, role: 'lead' as const }
  const admin = (name: string, p: object = {}) => invoke(env, owner, name, p)
  const run = (name: string, p: object = {}) => invoke(env, lead, name, p)
  assert.ok(!(await available(env, member)).some(([, t]) => t.feature === 'sales'))
  await assert.rejects(invoke(env, member, 'sales_summary', {}), { code: 'FORBIDDEN' })
  await assert.rejects(
    invoke(env, { ...owner, scopes: ['work:read'] }, 'products_create', { name: 'Video', price_vnd: 100 }),
    { code: 'FORBIDDEN' },
  )
  await assert.rejects(invoke(env, { ...owner, scopes: ['work:write'] }, 'sales_summary', {}), {
    code: 'FORBIDDEN',
  })
  await env.DB.prepare("UPDATE memberships SET role='lead' WHERE org_id=? AND user_id=?")
    .bind(lead.orgId, lead.userId)
    .run()
  await assert.rejects(run('products_create', { name: 'Video', price_vnd: 10 }), { code: 'FORBIDDEN' })
  const customer = await run('customers_create', { name: 'An' })
  const first = await run('deals_create', { customer_ref: 'An', name: 'Gala', amount_vnd: 100 })
  const second = await run('tickets_create', { customer_ref: 'An', name: 'Mất vé' })
  const privateCustomer = await admin('customers_create', { name: 'Mai' })
  await admin('deals_create', { name: 'Private', customer_ref: privateCustomer.ref, amount_vnd: 1000 })
  const one = await run('sales_summary', { limit: 1 })
  assert.equal(one.pipeline_vnd, 100)
  const two = await run('sales_summary', { limit: 1, cursor: one.next_cursor })
  assert.deepEqual(new Set([one.items[0].ref, two.items[0].ref]), new Set([first.ref, second.ref]))
  assert.equal(two.next_cursor, null)
  const deal = { kind: 'deal', ref: first.ref }
  await assert.rejects(invoke(env, other, 'sales_get', deal), { code: 'NOT_FOUND' })
  assert.equal((await invoke(env, other, 'sales_summary', {})).counts.open_tickets, 0)
  await assert.rejects(run('sales_get', { kind: 'deal', ref: 'Private' }), { code: 'NOT_FOUND' })
  await admin('access_grant', {
    kind: 'customer',
    ref: customer.ref,
    subject_type: 'user',
    subject_ref: lead.userId,
    effect: 'deny',
    expected_version: 1,
  })
  assert.equal((await run('sales_summary')).pipeline_vnd, 0)
  await assert.rejects(run('sales_get', deal), { code: 'NOT_FOUND' })
  await assert.rejects(
    run('tickets_update', { ticket_ref: second.ref, expected_version: 1, status: 'resolved' }),
    { code: 'NOT_FOUND' },
  )
  await admin('features_set', { feature: 'customers', enabled: false })
  assert.equal((await admin('sales_summary')).counts.open_deals, 0)
  await assert.rejects(admin('sales_get', deal), { code: 'NOT_FOUND' })
  await admin('features_set', { feature: 'sales', enabled: false })
  await assert.rejects(admin('sales_summary'), { code: 'FEATURE_DISABLED' })
  await admin('features_set', { feature: 'sales', enabled: true })
  await admin('features_set', { feature: 'customers', enabled: true })
  assert.equal((await admin('sales_summary')).counts.open_deals, 2)
  await env.DB.prepare('UPDATE memberships SET active=0 WHERE org_id=? AND user_id=?')
    .bind(owner.orgId, owner.userId)
    .run()
  assert.deepEqual((await admin('sales_summary')).items, [])
  await assert.rejects(admin('products_create', { name: 'New', price_vnd: 1 }), { code: 'VERSION_CONFLICT' })
})
