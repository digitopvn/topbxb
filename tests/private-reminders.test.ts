import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import { invoke } from '../src/catalog.js'
import { digest } from '../src/shared.js'
import { runScheduled } from '../src/automation/index.js'
import { setup } from './fixtures.js'
import { personalMcp, privateReceiver } from './private-reminder-gateway.js'

async function workspace(t: TestContext) {
  const { env, member, owner } = await setup()
  const gateway = await privateReceiver(t, env)
  const connect = await personalMcp(env, member)
  const email: string[] = []
  env.EMAIL_TRANSPORT = async (_, __, body) => {
    email.push(body)
  }
  const run = (name: string, args = {}) => invoke(env, member, name, args)
  const choose = (channel = 'discord') => run('delivery_targets_choose', { channel })
  const latest = async () => (await run('deliveries_status', { limit: 1 })).deliveries[0]
  const tick = (day: number, time = '01:30') =>
    runScheduled(env, new Date('2030-06-' + day + 'T' + time + ':00Z'))
  await env.DB.exec(`
    UPDATE organizations SET name='Saigon Events' WHERE id='first';
    INSERT INTO memberships VALUES('second','member','member',1);
    INSERT INTO teams (id,org_id,name) VALUES('crew','first','Production');
    INSERT INTO team_members VALUES('first','crew','member');
    INSERT INTO projects (id,org_id,name,team_id) VALUES('project','first','Show','crew');
    INSERT INTO tasks(id,org_id,project_id,title,assignee_id) VALUES('task','first','project','Rehearsal','member');
  `)
  return { env, member, owner, connect, run, choose, latest, tick, email, ...gateway }
}

test('a personal MCP offer binds this member and company, stays encrypted and waits for confirmation', async (t) => {
  const { env, owner, member, run, choose, connect, offer, behavior } = await workspace(t)
  const { token, route } = offer('telegram')
  await assert.rejects(run('reminders_connect', { token }), { code: 'INVALID_INPUT' })
  await assert.rejects(run('reminders_connect', { _meta: {} }), { code: 'INVALID_INPUT' })
  const readOnly = { ...member, scopes: ['work:read'] }
  const shared = { ...member, privateReminder: () => ({ token }) }
  await assert.rejects(invoke(env, readOnly, 'reminders_connect', {}), { code: 'FORBIDDEN' })
  await assert.rejects(invoke(env, shared, 'reminders_connect', {}), { code: 'CONNECT_REQUIRED' })
  assert.equal((await connect()).structuredContent.error.code, 'CONNECT_REQUIRED')
  assert.equal((await connect('invalid')).isError, true)
  const origin = env.DEWEE_REMINDER_ORIGIN!
  for (const invalid of [origin.replace('https:', 'http:'), origin + '/wrong', origin + '?forward=1']) {
    env.DEWEE_REMINDER_ORIGIN = invalid
    assert.equal((await connect()).structuredContent.error.code, 'CONNECT_REQUIRED')
    assert.equal((await connect('invalid')).structuredContent.error.code, 'CONNECT_REQUIRED')
    assert.equal((await connect(token)).structuredContent.error.code, 'REMINDER_NOT_CONFIGURED')
  }
  assert.equal(behavior.requests, 0)
  env.DEWEE_REMINDER_ORIGIN = origin
  const pending = (await connect(token, { idempotency_key: 'link-telegram' })).structuredContent
  assert.equal(pending.state, 'pending')
  assert.ok(pending.text.includes('nhắc việc xác nhận ' + route.ref.slice(0, 8)))
  assert.match(pending.text, /Saigon Events · Telegram/)
  assert.equal(route.company, 'Saigon Events')
  assert.equal(route.binding, await digest(JSON.stringify([env.PUBLIC_URL, 'first', 'member'])))
  assert.equal(behavior.requests, 1)
  const refused = await connect('dpr_' + 'x'.repeat(43))
  assert.equal(refused.structuredContent.error.code, 'REMINDER_GATEWAY_REFUSED')
  assert.deepEqual(refused.structuredContent.error.details, { gateway_status: 403 })
  for (const table of ['private_reminder_routes', 'audit_events', 'commands', 'outbox']) {
    const data = await env.DB.prepare('SELECT * FROM ' + table).all()
    assert.ok(data.results.length && !JSON.stringify(data.results).includes(token))
  }
  const second = { ...member, orgId: 'second' }
  for (const wrong of [second, owner]) {
    assert.deepEqual((await invoke(env, wrong, 'delivery_targets_list', {})).available, ['email'])
    const unlink = invoke(env, wrong, 'reminders_unlink', { channel: 'telegram' })
    await assert.rejects(unlink, { code: 'NOT_FOUND' })
  }
  await assert.rejects(choose('telegram'), { code: 'CONNECT_REQUIRED' })
  route.state = 'active'
  assert.deepEqual((await run('schedules_set')).destination.available, ['email', 'telegram'])
  assert.equal((await choose('telegram')).effective, 'telegram')
  await env.DB.exec("UPDATE memberships SET active=0 WHERE org_id='first' AND user_id='member'")
  assert.equal(await env.DB.prepare('SELECT COUNT(*) AS n FROM private_reminder_routes').first('n'), 0)
  assert.deepEqual((await env.DB.prepare('PRAGMA foreign_key_check').all()).results, [])
})

test('a replacement waits for confirmation and choice, unlink blocks immediately even during an outage', async (t) => {
  const { env, owner, member, run, choose, connect, offer, behavior, tick, calls, email, latest } =
    await workspace(t)
  const first = offer()
  const second = offer()
  const other = offer('zalo_personal')
  assert.match((await connect(first.token, {}, 'en')).structuredContent.text, /reminders confirm/)
  first.route.state = 'active'
  assert.equal((await run('schedules_list')).destination.private_routes[0].state, 'active')
  await choose()
  await run('schedules_set')
  await connect(second.token)
  await connect(other.token)
  other.route.state = 'active'
  assert.equal((await run('delivery_targets_list')).effective, 'discord')
  await Promise.all([tick(17), tick(17)])
  assert.equal(calls.length, 1)
  assert.equal(calls[0].ref, first.route.ref)
  assert.match(calls[0].content, /^Saigon Events\n.*\n• Rehearsal/)
  const accepted = await latest()
  assert.equal(accepted.receipt, calls[0].receipt)
  assert.equal(accepted.id, calls[0].id)
  second.route.state = 'active'
  assert.equal((await run('schedules_list')).destination.effective, 'unavailable')
  await tick(18)
  assert.equal(calls.length, 1)
  await choose()
  await invoke(env, owner, 'delivery_targets_set', { member_email: member.email, enabled: false })
  await tick(19)
  assert.equal(calls[1].ref, second.route.ref)
  behavior.unlink = false
  await assert.rejects(run('reminders_unlink', { channel: 'discord' }), { code: 'UNLINK_PENDING' })
  await tick(20)
  assert.equal(calls.length, 2)
  behavior.unlink = true
  await run('reminders_unlink', { channel: 'discord' })
  assert.equal(second.route.state, 'revoked')
  await tick(21)
  assert.equal(calls.length, 2)
  assert.deepEqual(email, [])
  assert.equal((await choose('zalo_personal')).effective, 'zalo_personal')
  await tick(24)
  assert.equal(calls[2].ref, other.route.ref)
})

test('a denied, paused or ambiguous private send never falls back, only a pre-send throttle retries', async (t) => {
  const { env, run, choose, connect, offer, behavior, tick, calls, email, latest } = await workspace(t)
  const { token, route } = offer()
  await connect(token)
  route.state = 'active'
  await choose()
  await run('schedules_set')
  for (const [day, behaviorName, expected] of [
    [17, 'denied', 'failed'],
    [18, 'interrupted', 'unknown'],
    [19, 'wrong', 'unknown'],
  ] as const) {
    behavior.delivery = behaviorName
    await tick(day)
    await tick(day, '02:00')
    assert.equal((await latest()).status, expected)
    assert.equal((await latest()).receipt, null)
  }
  assert.equal(calls.length, 3)
  behavior.delivery = 'busy'
  await tick(20)
  assert.equal((await latest()).status, 'retry')
  behavior.delivery = 'sent'
  await tick(20, '01:35')
  assert.equal(calls[3].id, calls[4].id)
  assert.equal((await latest()).status, 'accepted')
  route.state = 'paused'
  assert.equal((await run('delivery_targets_list')).effective, 'unavailable')
  await tick(21)
  assert.equal(calls.length, 5)
  route.state = 'active'
  await tick(24)
  assert.equal(calls.length, 6)
  assert.equal((await latest()).status, 'accepted')
  const key = env.DEWEE_REMINDER_KEY
  env.DEWEE_REMINDER_KEY = crypto.randomUUID()
  assert.equal((await run('delivery_targets_list')).effective, 'unavailable')
  env.DEWEE_REMINDER_KEY = key
  assert.equal((await run('delivery_targets_list')).effective, 'discord')
  await env.DB.exec("UPDATE private_reminder_routes SET credential='invalid'")
  await tick(25)
  assert.equal(calls.length, 6)
  assert.deepEqual(email, [])
})

test('starting a private schedule pins a confirmed chat and rolls back both writes on failure', async (t) => {
  const { env, run, choose, connect, offer, tick, calls, email } = await workspace(t)
  const { token, route } = offer()
  await connect(token)
  const hours = { brief_at: '09:00', weekends: true, quiet_start: '19:15', quiet_end: '07:30' }
  const start = () => run('schedules_set', { private_channel: 'discord', ...hours })
  await assert.rejects(start(), { code: 'CONNECT_REQUIRED' })
  assert.equal((await run('schedules_list')).active, false)
  await choose('email')
  await run('schedules_set', { brief_at: '10:00' })
  await run('schedules_pause')
  route.state = 'active'
  await env.DB.exec(
    "CREATE TRIGGER block_start BEFORE UPDATE ON schedules BEGIN SELECT RAISE(ABORT, 'reject schedule'); END;",
  )
  await assert.rejects(start())
  await env.DB.exec('DROP TRIGGER block_start')
  const original = await run('schedules_list')
  assert.equal(original.active, false)
  assert.equal(original.schedule.brief_at, '10:00')
  assert.equal(original.destination.preferred, 'email')
  const started = await start()
  const stored = (await run('schedules_list')).schedule
  for (const [field, value] of Object.entries(hours)) {
    assert.equal(started[field], value)
    assert.equal(started[field], field === 'weekends' ? Boolean(stored[field]) : stored[field])
  }
  assert.equal(started.destination.effective, 'discord')
  assert.equal(started.destination.private_only, true)
  await tick(17, '02:00')
  assert.equal(calls.length, 1)
  assert.equal(calls[0].ref, route.ref)
  assert.deepEqual(email, [])
  await run('schedules_pause')
  const pending = offer()
  await connect(pending.token)
  await assert.rejects(start(), { code: 'CONNECT_REQUIRED' })
  assert.equal((await run('schedules_list')).active, false)
})

test('the same member receives distinct company briefs and ciphertext cannot cross bindings', async (t) => {
  const { env, member, run, choose, connect, offer, tick, calls, email, behavior } = await workspace(t)
  const second = { ...member, orgId: 'second' }
  await env.DB.exec(`UPDATE organizations SET name='Studio Two' WHERE id='second';
    INSERT INTO teams (id,org_id,name) VALUES('crew2','second','Design');
    INSERT INTO team_members VALUES('second','crew2','member');
    INSERT INTO projects (id,org_id,name,team_id) VALUES('project2','second','Website','crew2');
    INSERT INTO tasks(id,org_id,project_id,title,assignee_id) VALUES('task2','second','project2','Wireframes','member');`)
  const [a, b] = [offer(), offer()]
  await connect(a.token)
  await connect(b.token, {}, 'vi', 'second')
  assert.notEqual(a.route.binding, b.route.binding)
  a.route.state = b.route.state = 'active'
  await choose()
  await invoke(env, second, 'delivery_targets_choose', { channel: 'discord' })
  await run('schedules_set')
  await invoke(env, second, 'schedules_set', {})
  await tick(17)
  assert.equal(calls.length, 2)
  const one = calls.find((c) => c.ref === a.route.ref)!
  const two = calls.find((c) => c.ref === b.route.ref)!
  assert.match(one.content, /^Saigon Events\n.*\n• Rehearsal/)
  assert.match(two.content, /^Studio Two\n.*\n• Wireframes/)
  assert.doesNotMatch(one.content, /Wireframes/)
  assert.doesNotMatch(two.content, /Rehearsal/)
  await env.DB.exec(`UPDATE private_reminder_routes SET credential=(
    SELECT credential FROM private_reminder_routes WHERE org_id='second') WHERE org_id='first'`)
  const before = behavior.requests
  assert.equal((await run('delivery_targets_list')).effective, 'unavailable')
  assert.equal(behavior.requests, before)
  await assert.rejects(run('reminders_unlink', { channel: 'discord' }), { code: 'UNLINK_PENDING' })
  assert.equal(b.route.state, 'active')
  assert.deepEqual(email, [])
})
