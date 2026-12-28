import assert from 'node:assert/strict'
import test from 'node:test'
import { invoke } from '../src/catalog.js'
import type { Actor } from '../src/shared.js'
import { business } from '../src/ui/business.js'
import { customerPage } from '../src/ui/customer-page.js'
import { dayPlan } from '../src/ui/day-plan.js'
import { directoryRecords } from '../src/ui/directory-records.js'
import { setup } from './fixtures.js'

function customerUI(actor: Actor, paused = '') {
  const admin = ['owner', 'admin'].includes(actor.role)
  return new Function(
    'me', 'admin', 'manager', 'enabled', 't', 'matchMedia',
    dayPlan + directoryRecords + customerPage + '\nreturn {custMatches,custSales}',
  )(
    { member_ref: actor.userId, scopes: actor.scopes },
    admin,
    admin || actor.role === 'lead',
    (feature: string) => feature !== paused,
    (vi: string) => vi,
    () => undefined,
  )
}

test('Duplicate hints match visible customers before saving and omit contact details', async () => {
  const { env, owner, other } = await setup()
  const create = (fields: object) => invoke(env, owner, 'customers_create', fields)
  const first = await create({ name: 'Đông Nam', phone: '0900123456', email: 'sales@example.invalid' })
  const second = await create({ name: 'Dong Nam' })
  await invoke(env, other, 'customers_create', { name: 'Đông Nam', email: 'sales@example.invalid' })
  const { items } = await invoke(env, owner, 'customers_find', {})
  const { custMatches } = customerUI(owner)
  const draft = { name: ' DONG   NAM ', phone: '+84 900 123 456', email: 'SALES@example.invalid' }
  assert.deepEqual(custMatches(items, draft), [
    { ref: first.ref, name: first.name, fields: ['name', 'email', 'phone'] },
    { ref: second.ref, name: second.name, fields: ['name'] },
  ])
  assert.deepEqual(custMatches(items, { phone: '0084 900.123.456' }), [
    { ref: first.ref, name: first.name, fields: ['phone'] },
  ])
  assert.deepEqual(custMatches(items, { name: 'Dong', email: '', phone: '' }), [])
  assert.equal((await invoke(env, owner, 'customers_find', {})).items.length, 2)
  const saved = await create(draft)
  assert.deepEqual(new Set(saved.duplicates.map((r: { ref: string }) => r.ref)), new Set([first.ref, second.ref]))
})

test('A sale starts with the selected customer even when names collide and follows ownership and grants', async () => {
  const { env, owner, member } = await setup()
  const lead = { ...member, role: 'lead' as const }
  await env.DB.prepare("UPDATE memberships SET role='lead' WHERE org_id=? AND user_id=?")
    .bind(lead.orgId, lead.userId)
    .run()
  const run = (name: string, args: object) => invoke(env, owner, name, args)
  const first = await run('customers_create', { name: 'Gala' })
  const assigned = await run('customers_create', { name: 'Gala', owner_ref: lead.userId })
  const get = (ref: string) => run('customers_get', { customer_ref: ref })
  const customer = await get(assigned.ref)
  const paths = customerUI(lead).custSales(customer)
  assert.equal(paths.all, '#sales?customer=' + assigned.ref)
  const params = new URLSearchParams(paths.create.split('?')[1])
  assert.equal(params.get('new'), 'deal')
  const deal = await invoke(env, lead, 'deals_create', {
    customer_ref: params.get('customer'), name: 'Launch', amount_vnd: 100,
  })
  const { items } = await run('sales_summary', { customer_ref: assigned.ref })
  assert.equal(items[0].ref, deal.ref)
  assert.equal(paths.record(items[0], 'deals'), paths.all + '&deal=' + deal.ref)
  assert.equal(paths.record({ kind: 'quote', ref: 'q/7' }, 'quotes'), paths.all + '&tab=quotes&sale=q%2F7')
  assert.equal((await run('sales_summary', { customer_ref: first.ref })).items.length, 0)
  assert.equal(customerUI(lead).custSales(await get(first.ref)), null)
  assert.equal(customerUI(member).custSales(customer), null)
  assert.equal(customerUI({ ...owner, scopes: ['work:read'] }).custSales(customer), null)
  assert.equal(customerUI({ ...owner, scopes: ['work:write'] }).custSales(customer), null)
  for (const paused of ['customers', 'sales']) assert.equal(customerUI(owner, paused).custSales(customer), null)
  assert.equal(customerUI(owner).custSales({ ...customer, archived: true }), null)
})

test('A recorded follow-up uses the current reader language and preserves the original note', () => {
  const dateFunctions = business.slice(business.indexOf('const vnZone='), business.indexOf('const cash='))
  const render = (vi: boolean) => new Function(
    'vi', 't', 'matchMedia', dateFunctions + customerPage + '\nreturn custHistoryText',
  )(vi, (vn: string, en: string) => vi ? vn : en, () => ({}))
  const vn = render(true), en = render(false)
  assert.equal(vn('Follow-up completed · 2026-12-29 · Meet · 10:00'), 'Đã hoàn tất theo dõi · 29/12/2026 · Meet · 10:00')
  assert.equal(en('Đã hoàn tất theo dõi · 2026-12-29 · Gọi lại'), 'Follow-up completed · 29 Dec 2026 · Gọi lại')
  assert.equal(vn('Follow-up completed · Confirm venue'), 'Đã hoàn tất theo dõi · Confirm venue')
  assert.equal(vn('Follow-up completed · 2026-02-31'), 'Đã hoàn tất theo dõi · 2026-02-31')
  assert.equal(vn('Follow-up completed yesterday'), 'Follow-up completed yesterday')
  assert.equal(vn('Note · Follow-up completed'), 'Note · Follow-up completed')
  assert.equal(vn(null), null)
})
