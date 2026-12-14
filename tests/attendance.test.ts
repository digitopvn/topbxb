import { test } from 'node:test'
import assert from 'node:assert/strict'
import { available, invoke } from '../src/catalog.js'
import { setup } from './fixtures.js'

const period = '2027-01'
const shift = { start_at: '2026-12-31T23:30:00+07:00', end_at: '2027-01-01T01:15:00+07:00' }
const plan = { period, member_ref: 'member', hourly_rate: 60_000 }
async function workplace() {
  const { env, member, owner, other } = await setup()
  const call = (name: string, p: object = {}, a = owner) => invoke(env, a, name, p)
  const input = { ...shift, idempotency_key: 'overnight' }
  const entry = await call('attendance_record', input, member)
  const approval = { attendance_ref: entry.ref, expected_version: 1, status: 'approved' }
  return { call, env, member, owner, other, input, entry, approval }
}

test('An overnight shift splits at Vietnam month end. Only locked statements appear in personal reports.', async () => {
  const { call, member, other, input, entry, approval } = await workplace()
  assert.equal((await call('attendance_record', input, member)).ref, entry.ref)
  assert.equal((await call('attendance_list', { period: '2026-12' }, member)).items[0].period_minutes, 30)
  assert.equal((await call('attendance_list', { period }, member)).items[0].period_minutes, 75)
  assert.equal((await call('attendance_list', { period, all_members: true }, other)).items.length, 0)
  await assert.rejects(call('attendance_decide', approval, other), { code: 'NOT_FOUND' })
  await assert.rejects(call('payroll_draft', plan), { code: 'INVALID_INPUT' })
  await call('attendance_decide', approval)
  const draft = await call('payroll_draft', { ...plan, adjustment: 1_000, reason: 'Meal' })
  assert.deepEqual([draft.minutes, draft.gross_pay], [75, 76_000])
  const update = { payroll_ref: draft.ref, expected_version: 1, action: 'approve' }
  await assert.rejects(call('payroll_update', { ...update, action: 'lock' }), { code: 'INVALID_INPUT' })
  await call('payroll_update', update)
  assert.equal((await call('payroll_list', { period }, member)).items.length, 0)
  await call('payroll_update', { ...update, action: 'lock', expected_version: 2 })
  const own = (await call('payroll_list', { period }, member)).items
  assert.equal(own.length, 1)
  assert.equal(own[0].gross_pay, 76_000)
  assert.deepEqual(own[0].sources, [{ ref: entry.ref, version: 2, minutes: 75, status: 'approved' }])
  assert.equal((await call('payroll_list', { period, all_members: true }, other)).items.length, 0)
  await assert.rejects(call('payroll_list', { period, member_ref: 'owner' }, member), { code: 'FORBIDDEN' })
  await assert.rejects(call('payroll_list', { period, all_members: true }, member), { code: 'FORBIDDEN' })
  const correction = {
    attendance_ref: entry.ref,
    expected_version: 2,
    reason: 'Missing half hour',
    start_at: '2026-12-31T22:00:00+07:00',
    end_at: '2026-12-31T23:00:00+07:00',
  }
  await assert.rejects(call('attendance_correct', correction, member), { code: 'PERIOD_LOCKED' })
  const reopen = { ...update, expected_version: 3, action: 'reopen' }
  await assert.rejects(call('payroll_update', reopen), { code: 'INVALID_INPUT' })
  await call('payroll_update', { ...reopen, reason: 'Review overnight hours' })
  assert.equal((await call('payroll_list', { period }, member)).items.length, 0)
  assert.equal((await call('attendance_correct', correction, member)).status, 'pending')
})

test('A correction with unchanged hours invalidates a pay draft. Recalculation is versioned and rounds once.', async () => {
  const { call, env, member, entry, approval } = await workplace()
  await call('attendance_decide', approval)
  const draft = await call('payroll_draft', { ...plan, hourly_rate: 101 })
  assert.equal(draft.gross_pay, 126)
  await assert.rejects(call('payroll_draft', plan), { code: 'VERSION_CONFLICT' })
  const correction = {
    attendance_ref: entry.ref,
    expected_version: 2,
    reason: 'Earlier start',
    ...shift,
    start_at: '2026-12-31T23:00:00+07:00',
  }
  await call('attendance_correct', correction, member)
  await assert.rejects(call('attendance_correct', correction, member), { code: 'VERSION_CONFLICT' })
  await call('attendance_decide', { ...approval, expected_version: 3 })
  const approve = { payroll_ref: draft.ref, expected_version: 1, action: 'approve' }
  await assert.rejects(call('payroll_update', approve), { code: 'STALE_DRAFT' })
  await assert.rejects(call('payroll_draft', { ...plan, adjustment: -1, expected_version: 1 }), {
    code: 'INVALID_INPUT',
  })
  const replacement = await call('payroll_draft', {
    ...plan,
    adjustment: -1_000,
    reason: 'Correction',
    expected_version: 1,
  })
  assert.equal(replacement.gross_pay, 74_000)
  await call('payroll_update', { ...approve, expected_version: 2 })
  const revisions = await env.DB.prepare('SELECT COUNT(*) n FROM payroll_revisions WHERE id=?')
    .bind(draft.ref)
    .first('n')
  assert.equal(revisions, 3)
})

test('Overlaps, stale identities and paused sources cannot alter attendance or approve pay', async () => {
  const { call, env, member, owner, approval } = await workplace()
  await assert.rejects(call('attendance_record', shift, member), { code: 'SHIFT_OVERLAP' })
  await assert.rejects(call('attendance_record', { ...shift, start_at: shift.end_at }, member), {
    code: 'INVALID_INPUT',
  })
  await assert.rejects(call('attendance_record', { ...shift, member_ref: 'owner' }, member), { code: 'FORBIDDEN' })
  await assert.rejects(call('attendance_decide', approval, member), { code: 'FORBIDDEN' })
  assert.ok(!(await available(env, member)).some(([name]) => name === 'payroll_draft'))
  await call('attendance_decide', approval)
  await call('features_set', { feature: 'attendance', enabled: false })
  await assert.rejects(call('payroll_draft', plan), { code: 'FEATURE_DISABLED' })
  await call('features_set', { feature: 'attendance', enabled: true })
  const next = { start_at: shift.end_at, end_at: '2027-01-01T02:00:00+07:00' }
  const attempts = await Promise.allSettled([
    call('attendance_record', next, member),
    call('attendance_record', next, member),
  ])
  assert.equal(attempts.filter((r) => r.status === 'fulfilled').length, 1)
  await env.DB.prepare('UPDATE memberships SET active=0 WHERE user_id=?').bind(owner.userId).run()
  await assert.rejects(call('attendance_list', { period, all_members: true }), { code: 'FORBIDDEN' })
  await assert.rejects(call('payroll_draft', plan), { code: 'FORBIDDEN' })
})

test('An administrator can settle existing shifts after offboarding without restoring employee access', async () => {
  const { call, env, member, owner, other, approval, entry } = await workplace()
  await call('members_deactivate', { member_ref: member.userId })
  const next = { start_at: shift.end_at, end_at: '2027-01-01T02:00:00+07:00' }
  await assert.rejects(call('attendance_record', next, member), { code: 'FORBIDDEN' })
  await assert.rejects(call('attendance_record', { ...next, member_ref: member.userId }), { code: 'NOT_FOUND' })
  await assert.rejects(call('payroll_draft', plan, other), { code: 'NOT_FOUND' })
  const history = await call('attendance_list', { period, member_ref: member.email })
  assert.equal(history.items[0].ref, entry.ref)
  assert.equal((await call('attendance_decide', approval)).status, 'approved')
  const draft = await call('payroll_draft', plan)
  assert.deepEqual([draft.gross_pay, draft.minutes], [75_000, 75])
  const approve = { payroll_ref: draft.ref, expected_version: 1, action: 'approve' }
  await call('payroll_update', approve)
  await call('payroll_update', { ...approve, expected_version: 2, action: 'lock' })
  const statements = await call('payroll_list', { period, member_ref: member.userId })
  assert.equal(statements.items[0].status, 'locked')
  await assert.rejects(call('payroll_list', { period }, member), { code: 'FORBIDDEN' })
  const reopen = { ...approve, expected_version: 3, action: 'reopen', reason: 'Review final adjustment' }
  assert.equal((await call('payroll_update', reopen)).status, 'draft')
  const active = await env.DB.prepare('SELECT active FROM memberships WHERE org_id=? AND user_id=?')
    .bind(owner.orgId, member.userId)
    .first('active')
  assert.equal(active, 0)
})
