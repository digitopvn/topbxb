import assert from 'node:assert/strict'
import test from 'node:test'
import { available, invoke } from '../src/catalog.js'
import { setup } from './fixtures.js'

test('Vietnam midnight moves follow-ups across the seven-day window before paging and search', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2027-01-01T16:59:59Z') })
  const { env, owner } = await setup()
  await env.DB.prepare('UPDATE users SET name=? WHERE id=?').bind('Hà', owner.userId).run()
  const call = (name: string, p: object = {}) => invoke(env, owner, name, p)
  const lead = (name: string, next_on?: string) =>
    call('leads_create', {
      name,
      next_on,
      next_step: 'Confirm launch approval',
      email: 'private@example.com',
    })
  const late = await lead('Đồng Khởi', '2027-01-01')
  const today = await lead('A', '2027-01-02')
  await lead('B', '2027-01-02')
  await lead('Next', '2027-01-09')
  await lead('Later', '2027-01-10')
  await lead('No date')
  await call('leads_create', { name: 'No plan', next_on: '2027-01-10' })
  await call('customers_create', { name: 'No owner', owner_ref: null })
  const lost = await lead('Lost', '2026-12-31')
  await call('crm_update', {
    customer_ref: lost.ref,
    expected_version: 1,
    stage: 'lost',
    reason: 'Cancelled',
  })
  const hidden = await lead('Archive', '2026-12-30')
  await call('customers_archive', { customer_ref: hidden.ref, expected_version: 1 })
  const before = await call('account_followups')
  assert.deepEqual([before.as_of, before.count, before.items[0].signals], ['2027-01-01', 6, ['today']])
  t.mock.timers.tick(1000)
  const one = await call('account_followups', { limit: 2 })
  const two = await call('account_followups', { cursor: one.next_cursor })
  assert.deepEqual(
    [one.as_of, one.through, one.count, one.next_cursor, two.next_cursor],
    ['2027-01-02', '2027-01-09', 7, today.ref, null],
  )
  const rows = [...one.items, ...two.items]
  assert.deepEqual(
    rows.map((x) => [x.title, x.signals]),
    [
      ['Đồng Khởi', ['overdue']],
      ['A', ['today']],
      ['B', ['today']],
      ['No owner', ['unassigned', 'no_next_step', 'no_date']],
      ['No plan', ['no_next_step']],
      ['No date', ['no_date']],
      ['Next', ['upcoming']],
    ],
  )
  assert.doesNotMatch(JSON.stringify(rows), /private@example.com|phone|score|reasons|fields/)
  const unassigned = rows[3]
  assert.equal(unassigned.action, 'customers_update')
  await call(unassigned.action, {
    customer_ref: unassigned.ref,
    expected_version: unassigned.version,
    owner_ref: 'me',
  })
  assert.equal((await call('account_followups', { q: 'No owner' })).items[0].owner, 'Hà')
  const found = await call('account_followups', { q: 'dong khoi' })
  assert.deepEqual(
    [found.count, found.items[0].owner, found.items[0].next_step],
    [1, 'Hà', 'Confirm launch approval'],
  )
  assert.equal(found.items[0].action, 'crm_update')
  await call(found.items[0].action, {
    customer_ref: late.ref,
    expected_version: found.items[0].version,
    next_on: '2027-02-10',
  })
  assert.equal((await call('account_followups', { q: 'dong khoi' })).count, 0)
  await assert.rejects(call('account_followups', { cursor: late.ref }), { code: 'INVALID_CURSOR' })
})

test('A future follow-up resurfaces while its owner lacks customer access', async () => {
  const { env, owner, member, other } = await setup()
  const call = (name: string, p: object = {}) => invoke(env, owner, name, p)
  const member_ref = member.userId
  const customer = await call('leads_create', {
    name: 'Spring launch',
    owner_ref: member_ref,
    next_step: 'Confirm delivery',
    next_on: '2099-05-01',
  })
  const checkUnassigned = async () => {
    const { count, items } = await call('account_followups')
    assert.equal(count, 1)
    const { ref, owner, signals, action, context } = items[0]
    assert.deepEqual([ref, owner, signals, action], [customer.ref, null, ['unassigned'], 'customers_update'])
    assert.ok(!context.includes(member_ref))
    assert.equal((await invoke(env, other, 'account_followups', {})).count, 0)
  }
  const checkAssigned = async () => assert.equal((await call('account_followups')).count, 0)
  await checkAssigned()
  // Membership in another company must not keep the owner eligible here.
  await env.DB.prepare("INSERT INTO memberships(org_id,user_id,role) VALUES(?,?,'member')")
    .bind(other.orgId, member_ref)
    .run()
  const active = (value: number) =>
    env.DB.prepare('UPDATE memberships SET active=? WHERE org_id=? AND user_id=?')
      .bind(value, owner.orgId, member_ref)
      .run()
  await active(0)
  await checkUnassigned()
  await active(1)
  await checkAssigned()
  await call('members_set_role', { member_ref, role: 'viewer' })
  await checkUnassigned()
  await call('members_set_role', { member_ref, role: 'member' })
  await checkAssigned()
  const target = { kind: 'customer', ref: customer.ref, subject_type: 'user', subject_ref: member_ref }
  await call('access_grant', { ...target, effect: 'deny', expected_version: 1 })
  await checkUnassigned()
  const guardedAssignment = (expected_version: number) =>
    call('customers_update', { customer_ref: customer.ref, owner_ref: member_ref, expected_version })
  await assert.rejects(guardedAssignment(2), { code: 'INVALID_INPUT' })
  await call('access_revoke', { ...target, expected_version: 2 })
  await checkAssigned()
  await call('teams_create', { name: 'Launch' })
  await call('teams_set_member', { member_ref, team_ref: 'Launch' })
  await call('access_grant', {
    ...target,
    subject_type: 'team',
    subject_ref: 'Launch',
    effect: 'deny',
    expected_version: 3,
  })
  await checkUnassigned()
  await assert.rejects(guardedAssignment(4), { code: 'INVALID_INPUT' })
  await call('teams_set_member', { member_ref, team_ref: 'Launch', enabled: false })
  await guardedAssignment(4)
  await checkAssigned()
})

test('Only customer managers see unresolved tickets. Sales pauses and live ACL changes also remove their signals.', async () => {
  const { env, owner, member, other } = await setup()
  const call = (name: string, p: object = {}, actor = owner) => invoke(env, actor, name, p)
  const customer = await call('leads_create', {
    name: 'Sao Mai',
    next_step: 'Plan launch',
    next_on: '2099-05-01',
  })
  const access = { kind: 'customer', ref: customer.ref, subject_type: 'user', subject_ref: member.userId }
  await call('access_grant', { ...access, effect: 'allow', expected_version: 1 })
  const ticket = (name: string) =>
    call('tickets_create', { name, customer_ref: customer.ref, body: 'Private case' })
  const first = await ticket('Private name')
  const second = await ticket('Private second')
  await call('tickets_update', { ticket_ref: first.ref, expected_version: 1, status: 'in_progress' })
  await call('deals_create', { customer_ref: customer.ref, name: 'Private deal', amount_vnd: 123456789 })
  const open = await call('account_followups')
  assert.deepEqual([open.count, open.items[0].signals, open.items[0].open_tickets], [1, ['open_tickets'], 2])
  assert.doesNotMatch(JSON.stringify(open), /Private|123456789|amount_vnd/)
  assert.equal(open.items[0].action, 'sales_summary')
  const sales = await call(open.items[0].action, { customer_ref: open.items[0].ref, kind: 'ticket' })
  assert.equal(sales.counts.open_tickets, open.items[0].open_tickets)
  for (const actor of [member, other]) assert.equal((await call('account_followups', {}, actor)).count, 0)
  await call('features_set', { feature: 'sales', enabled: false })
  assert.equal((await call('account_followups')).count, 0)
  await call('crm_update', { customer_ref: customer.ref, expected_version: 2, next_on: null })
  const paused = await call('account_followups')
  assert.deepEqual(paused.items[0].signals, ['no_date'])
  assert.ok(!('open_tickets' in paused.items[0]))
  assert.equal(paused.items[0].action, 'crm_update')
  const readOnly = await call('account_followups', {}, { ...owner, scopes: ['work:read'] })
  assert.equal(readOnly.items[0].action, 'crm_history')
  assert.equal(readOnly.items[0].can_finish, false)
  await call('features_set', { feature: 'sales', enabled: true })
  await call('tickets_update', { ticket_ref: second.ref, expected_version: 1, status: 'resolved' })
  const merged = await call('account_followups')
  assert.deepEqual([merged.count, merged.items[0].open_tickets], [1, 1])
  assert.equal(merged.items[0].can_finish, true)
  await call('customers_update', {
    customer_ref: customer.ref,
    expected_version: merged.items[0].version,
    owner_ref: null,
  })
  const [needsOwner] = (await call('account_followups')).items
  assert.deepEqual([needsOwner.can_assign, needsOwner.can_finish, needsOwner.open_tickets], [true, true, 1])
  await call('customers_update', {
    customer_ref: customer.ref,
    expected_version: needsOwner.version,
    owner_ref: 'me',
  })
  await call('tickets_update', { ticket_ref: first.ref, expected_version: 2, status: 'resolved' })
  assert.deepEqual((await call('account_followups')).items[0].signals, ['no_date'])
  await ticket('Private third')
  await env.DB.exec("UPDATE memberships SET role='lead' WHERE user_id='member' AND org_id='first'")
  const lead = { ...member, role: 'lead' as const, locale: 'en' as const }
  const read = await call('account_followups', {}, lead)
  assert.equal(read.items[0].action, 'crm_history')
  const history = await call(read.items[0].action, { customer_ref: read.items[0].ref }, lead)
  assert.equal(history.version, read.items[0].version)
  assert.notEqual(read.summary, paused.summary)
  assert.deepEqual(read.items[0].signals, ['no_date'])
  assert.ok(!('open_tickets' in read.items[0]))
  await call('access_grant', { ...access, effect: 'deny', expected_version: read.items[0].version })
  assert.equal((await call('account_followups', {}, lead)).count, 0)
  await assert.rejects(call('account_followups', {}, { ...owner, scopes: ['work:write'] }), {
    code: 'FORBIDDEN',
  })
  for (const feature of ['crm', 'customers']) {
    await call('features_set', { feature, enabled: false })
    assert.ok(!(await available(env, owner)).some(([name]) => name === 'account_followups'))
    await assert.rejects(call('account_followups'), { code: 'FEATURE_DISABLED' })
    await call('features_set', { feature, enabled: true })
  }
  await env.DB.exec("UPDATE memberships SET active=0 WHERE user_id='owner' AND org_id='first'")
  assert.equal((await call('account_followups')).count, 0)
})
