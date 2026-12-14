import assert from 'node:assert/strict'
import { test } from 'node:test'
import { runScheduled } from '../src/automation/index.js'
import { invoke } from '../src/catalog.js'
import { setup } from './fixtures.js'
import { receiver } from './reminder-receiver.js'

test('each scheduled send uses one current channel, respects receipt uncertainty and retries only safe outcomes', async (t) => {
  const { calls, behavior, route } = await receiver(t)
  const { env, member, owner } = await setup()
  const email: string[] = []
  env.EMAIL_TRANSPORT = async (to) => {
    email.push(to)
  }
  await env.DB.exec(`
    INSERT INTO teams (id,org_id,name) VALUES('crew','first','Production');
    INSERT INTO team_members VALUES('first','crew','member');
    INSERT INTO projects (id,org_id,name,team_id) VALUES('project','first','Show','crew');
    INSERT INTO tasks(id,org_id,project_id,title,assignee_id,due_at)
      VALUES('task','first','project','Rehearsal','member','2030-06-17T04:00:00.000Z');
  `)
  const routes = { discord: route('private-one'), zalo_personal: route('private-two') }
  const configure = () => {
    env.DEWEE_DESTINATIONS = JSON.stringify({ first: { member: routes } })
  }
  configure()
  const choose = (channel: string) => invoke(env, member, 'delivery_targets_choose', { channel })
  const latest = async () => (await invoke(env, member, 'deliveries_status', { limit: 1 })).deliveries[0]
  const tick = (day: number, time = '01:30') =>
    runScheduled(env, new Date('2030-06-' + day + 'T' + time + ':00Z'))
  for (const channel of Object.keys(routes)) {
    await invoke(env, owner, 'delivery_targets_set', { channel, member_email: member.email, enabled: true })
  }
  await choose('zalo_personal')
  await invoke(env, member, 'schedules_set', {})
  await Promise.all([tick(17), tick(17)])
  const brief = await latest()
  assert.equal(brief.channel, 'zalo_personal')
  assert.equal(brief.status, 'accepted')
  assert.deepEqual(calls, [
    {
      channel: routes.zalo_personal.channel,
      peer: routes.zalo_personal.chatId,
      id: brief.id,
      receipt: brief.receipt,
    },
  ])
  await choose('discord')
  await tick(17, '02:00')
  assert.equal((await latest()).channel, 'discord')
  assert.equal(calls[1].peer, routes.discord.chatId)
  assert.deepEqual(email, [])

  // Rotating the preferred peer must not switch silently to another approved DM.
  routes.discord.chatId = crypto.randomUUID()
  configure()
  await tick(17, '04:01')
  assert.equal(calls.length, 2)
  assert.equal((await latest()).channel, 'email')
  assert.deepEqual(email, [member.email])
  await choose('zalo_personal')
  for (const [day, reply] of [
    [18, 'mismatch'],
    [19, 'interrupt'],
  ] as const) {
    behavior.reply = reply
    await tick(day)
    await tick(day, '01:50')
    assert.equal((await latest()).status, 'unknown')
    assert.equal((await latest()).receipt, null)
  }
  assert.equal(calls.length, 4)
  assert.equal(email.length, 1)
  behavior.reply = 'refuse'
  await tick(20)
  assert.equal((await latest()).channel, 'email')
  assert.equal((await latest()).status, 'accepted')
  assert.equal(email.length, 2)
  behavior.reply = 'busy'
  await tick(21)
  assert.equal((await latest()).status, 'retry')
  await choose('email')
  await tick(21, '01:35')
  assert.equal((await latest()).channel, 'email')
  assert.equal((await latest()).attempts, 2)
  assert.equal(calls.length, 6)
  assert.equal(email.length, 3)

  await choose('zalo_personal')
  behavior.reply = 'refuse'
  behavior.beforeRefusal = () => invoke(env, member, 'schedules_pause', {})
  await tick(24)
  assert.equal((await latest()).status, 'cancelled')
  assert.equal(email.length, 3)
  await invoke(env, member, 'schedules_pause', { paused: false })
  // Revoke exactly as the scheduler claims the next occurrence.
  await env.DB.exec(`CREATE TRIGGER revoke_on_claim AFTER INSERT ON deliveries BEGIN
    DELETE FROM reminder_approvals WHERE org_id=NEW.org_id AND user_id=NEW.user_id;
  END;`)
  delete env.EMAIL_TRANSPORT
  await tick(25)
  assert.equal(calls.length, 7)
  assert.equal((await latest()).status, 'not_connected')
  assert.equal((await invoke(env, member, 'delivery_targets_list', {})).effective, 'unavailable')
})

test('email fallback rebuilds a brief and skips work that is no longer visible, due or permitted', async (t) => {
  const { behavior, route, calls } = await receiver(t)
  const { env, member, owner } = await setup()
  const messages: string[] = []
  env.EMAIL_TRANSPORT = async (_to, _subject, text) => {
    messages.push(text)
  }
  env.DEWEE_DESTINATIONS = JSON.stringify({ first: { member: route('private') } })
  await env.DB.exec(`
    INSERT INTO teams (id,org_id,name) VALUES('crew','first','Production');
    INSERT INTO team_members VALUES('first','crew','member');
    INSERT INTO projects (id,org_id,name,team_id) VALUES('project','first','Show','crew');
    INSERT INTO tasks(id,org_id,project_id,title,assignee_id) VALUES
      ('handoff','first','project','Handed off','member'),('keep','first','project','Still assigned','member');
  `)
  await invoke(env, owner, 'delivery_targets_set', { member_email: member.email, enabled: true })
  await invoke(env, member, 'schedules_set', {})
  const latest = async () => (await invoke(env, member, 'deliveries_status', { limit: 1 })).deliveries[0]
  behavior.reply = 'refuse'
  behavior.beforeRefusal = () => env.DB.exec("UPDATE tasks SET assignee_id='owner' WHERE id='handoff'")
  await runScheduled(env, new Date('2030-06-17T01:30:00Z'))
  assert.equal((await latest()).status, 'accepted')
  assert.match(messages[0], /Still assigned/)
  assert.doesNotMatch(messages[0], /Handed off/)

  behavior.beforeRefusal = () =>
    env.DB.exec("INSERT INTO acl_entries VALUES('first','project','project','user','member','deny')")
  await runScheduled(env, new Date('2030-06-18T01:30:00Z'))
  assert.equal((await latest()).status, 'cancelled')
  await env.DB.exec('DELETE FROM acl_entries')
  behavior.beforeRefusal = () =>
    env.DB.exec("INSERT INTO snoozes VALUES('first','member','keep','2030-06-19T03:30:00.000Z')")
  await runScheduled(env, new Date('2030-06-19T01:30:00Z'))
  assert.equal((await latest()).status, 'cancelled')

  const now = new Date('2030-06-20T11:29:59Z')
  behavior.beforeRefusal = async () => now.setUTCSeconds(60)
  await runScheduled(env, now)
  assert.equal((await latest()).status, 'cancelled')
  assert.equal(calls.length, 4)
  assert.equal(messages.length, 1)
})
