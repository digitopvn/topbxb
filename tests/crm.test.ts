import assert from 'node:assert/strict'
import test from 'node:test'
import { setup } from './fixtures.js'
import { invoke, available } from '../src/catalog.js'

test('Conversion preserves customer identity, typed fields, stage history and scoped results', async () => {
  const { env, owner, other, member } = await setup()
  const run = (name: string, p: any = {}) => invoke(env, owner, name, p)
  const p = { name: 'Hạt Dẻ', source: 'Gala', idempotency_key: 'gala-1' }
  const r = await run('leads_create', p)
  assert.equal((await run('leads_create', p)).ref, r.ref)
  await run('fields_create', { name: 'Loại', kind: 'choice', choices: ['Sự kiện', 'Social'] })
  const change = { customer_ref: r.ref, expected_version: 1, stage: 'qualified' }
  await assert.rejects(run('crm_update', { ...change, fields: { Loại: '?' } }), { code: 'INVALID_FIELD' })
  await run('crm_update', { ...change, fields: { Loại: 'Social' } })
  await assert.rejects(run('crm_update', change), { code: 'VERSION_CONFLICT' })
  await run('segments_create', { name: 'Social', field: 'Loại', equals: 'Social' })
  await run('crm_update', { ...change, stage: 'customer', expected_version: 2 })
  const report = await run('crm_overview', { segment: 'Social' })
  assert.equal(report.conversion.percent, 100)
  assert.equal(report.items[0].ref, r.ref)
  assert.equal(
    report.items[0].score,
    report.items[0].reasons.reduce((n: number, v: any) => n + v.points, 0),
  )
  assert.equal((await run('crm_history', { customer_ref: r.ref })).items.length, 3)
  for (const actor of [other, member]) {
    assert.equal((await invoke(env, actor, 'crm_overview', {})).total, 0)
    await assert.rejects(invoke(env, actor, 'crm_history', { customer_ref: r.ref }), { code: 'NOT_FOUND' })
  }
  assert.ok(!(await available(env, member)).some(([name]) => name === 'leads_create'))
  await run('features_set', { feature: 'customers', enabled: false })
  assert.equal((await run('crm_overview')).total, 0)
  await assert.rejects(run('leads_create', { name: 'Hidden' }))
})
test('Reversible deduplication and cycle prevention are atomic', async () => {
  const { env, owner } = await setup()
  const run = (name: string, p: any = {}) => invoke(env, owner, name, p)
  const a = await run('leads_create', { name: 'Hà', phone: '0934567890' })
  const b = await run('customers_create', { name: 'Ha', phone: '+84934567890' })
  assert.equal((await run('customers_duplicates')).total, 2)
  const args = {
    customer_ref: a.ref,
    duplicate_ref: b.ref,
    expected_version: 1,
    duplicate_version: 2,
    confirm: true,
  }
  await assert.rejects(run('customers_consolidate', args), { code: 'VERSION_CONFLICT' })
  await run('customers_consolidate', { ...args, duplicate_version: 1 })
  assert.equal((await run('crm_overview')).total, 1)
  await run('customers_restore', { customer_ref: b.ref, expected_version: 2 })
  const rel = { customer_ref: a.ref, related_ref: b.ref, relation: 'subsidiary', expected_version: 2 }
  await run('customers_relate', rel)
  await assert.rejects(
    run('customers_relate', { ...rel, customer_ref: b.ref, related_ref: a.ref, expected_version: 3 }),
  )
  assert.equal((await run('customers_tree', { customer_ref: a.ref })).items[0].name, 'Ha')
})

test('A supplier linked to a customer survives both direct archive and duplicate consolidation', async () => {
  const { env, owner } = await setup()
  const run = (name: string, args: object) => invoke(env, owner, name, args)
  const customer = await run('customers_create', { name: 'Supplier' })
  const keep = await run('customers_create', { name: 'Supplier' })
  await run('vendors_create', { name: 'Stage equipment', customer_ref: customer.ref })
  await assert.rejects(run('customers_archive', { customer_ref: customer.ref, expected_version: 1 }), {
    code: 'CUSTOMER_IN_USE',
  })
  await assert.rejects(
    run('customers_consolidate', {
      customer_ref: keep.ref,
      expected_version: 1,
      duplicate_ref: customer.ref,
      duplicate_version: 1,
      confirm: true,
    }),
    { code: 'VERSION_CONFLICT' },
  )
  assert.equal((await run('finance_list', { kind: 'vendor' })).items.length, 1)
  assert.equal((await run('crm_overview', {})).items.length, 2)
})
