import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { test } from 'node:test'
import { invoke } from '../src/catalog.js'
import { digest } from '../src/shared.js'
import { setup } from './fixtures.js'

function dm(channel: string) {
  return {
    kind: 'dm',
    channel,
    chatId: crypto.randomUUID(),
    url: 'https://gateway.example.org/v1/webhooks/message',
    token: crypto.randomUUID(),
  }
}

test('upgrading keeps legacy opt-in, the approved digest and the existing schedule intact', async () => {
  const route = { ...dm('private-channel'), operator_note: 'verified separately' }
  const hash = await digest(JSON.stringify(['first', 'member', route.url, route.channel, route.chatId]))
  const db = new DatabaseSync(':memory:')
  try {
    for (const name of ['0001-organizations', '0004-automation'])
      db.exec(readFileSync('migrations/' + name + '.sql', 'utf8'))
    db.exec(`INSERT INTO organizations VALUES('first','First');
      INSERT INTO users VALUES('member','member@example.com','Member','vi');
      INSERT INTO memberships VALUES('first','member','member',1);
      INSERT INTO schedules(org_id,user_id,brief_at) VALUES('first','member','09:40')`)
    db.prepare("INSERT INTO notification_targets VALUES('first','member',1,'owner',?)").run(hash)
    db.exec(readFileSync('migrations/0016-reminder-destinations.sql', 'utf8'))
    db.prepare("INSERT INTO reminder_preferences VALUES('first','member','dewee',?)").run(hash)
    db.exec(readFileSync('migrations/0017-private-reminder-routes.sql', 'utf8'))
    assert.equal(
      db.prepare("SELECT binding_digest FROM reminder_preferences WHERE user_id='member'").get()
        ?.binding_digest,
      hash,
    )
    assert.equal(
      db.prepare("SELECT binding_digest FROM approved_reminder_routes WHERE channel='dewee'").get()
        ?.binding_digest,
      hash,
    )
    assert.equal(db.prepare('SELECT brief_at FROM schedules').get()?.brief_at, '09:40')
    assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), [])
  } finally {
    db.close()
  }

  const { env, member, owner } = await setup()
  env.DEWEE_DESTINATIONS = JSON.stringify({ first: { member: route } })
  await env.DB.prepare("INSERT INTO notification_targets VALUES('first','member',1,'owner',?)")
    .bind(hash)
    .run()
  const read = () => invoke(env, member, 'delivery_targets_list', {})
  assert.equal((await read()).effective, 'dewee')
  const wrapped = { dewee: route, discord: dm('private-discord'), zalo_personal: dm('private-zalo') }
  env.DEWEE_DESTINATIONS = JSON.stringify({ first: { member: wrapped } })
  assert.equal((await read()).effective, 'dewee')
  const manage = (channel: string, enabled: boolean) =>
    invoke(env, owner, 'delivery_targets_set', { member_email: member.email, channel, enabled })
  await manage('discord', true)
  await manage('zalo_personal', true)
  assert.deepEqual((await read()).available, ['email', 'dewee', 'zalo_personal', 'discord'])
  assert.equal((await read()).effective, 'dewee')
  await invoke(env, member, 'delivery_targets_choose', { channel: 'discord' })
  await manage('dewee', false)
  assert.equal((await read()).effective, 'discord')
  await manage('dewee', true)
  assert.equal((await read()).effective, 'discord')
  await manage('discord', false)
  assert.equal((await read()).preferred, 'email')
  await manage('zalo_personal', false)
  await invoke(env, member, 'delivery_targets_choose', { channel: 'email' })
  await invoke(env, owner, 'delivery_targets_set', { member_email: member.email, enabled: true })
  assert.deepEqual(await read(), {
    preferred: 'email',
    effective: 'unavailable',
    available: ['email', 'dewee'],
    email_connected: false,
  })
  await invoke(env, member, 'delivery_targets_choose', { channel: 'dewee' })
  assert.equal((await read()).effective, 'dewee')
  await invoke(env, owner, 'delivery_targets_set', { member_email: member.email, enabled: false })
  assert.deepEqual((await read()).available, ['email'])
})

test('only configured, currently approved private channels are selectable in the active company', async () => {
  const { env, member, owner, other } = await setup()
  const routes = { discord: dm('first-instance'), zalo_personal: dm('second-instance') }
  const configure = () => {
    env.DEWEE_DESTINATIONS = JSON.stringify({ first: { member: routes }, second: { member: routes } })
  }
  configure()
  await env.DB.exec("INSERT INTO memberships VALUES('second','member','member',1)")
  const second = { ...member, orgId: other.orgId }
  const read = () => invoke(env, member, 'delivery_targets_list', {})
  const choice = { channel: 'discord' }
  const grant = { ...choice, member_email: member.email, enabled: true }
  await assert.rejects(invoke(env, member, 'delivery_targets_set', grant), { code: 'FORBIDDEN' })
  await assert.rejects(invoke(env, member, 'delivery_targets_choose', choice), { code: 'CONNECT_REQUIRED' })
  await assert.rejects(invoke(env, owner, 'delivery_targets_set', { ...grant, chatId: 'room' }), {
    code: 'INVALID_INPUT',
  })
  await assert.rejects(invoke(env, owner, 'delivery_targets_set', { ...grant, member_email: other.email }), {
    code: 'NOT_FOUND',
  })
  await invoke(env, owner, 'delivery_targets_set', grant)
  await invoke(env, owner, 'delivery_targets_set', { ...grant, channel: 'zalo_personal' })
  assert.deepEqual(await read(), {
    preferred: 'email',
    effective: 'unavailable',
    available: ['email', 'zalo_personal', 'discord'],
    email_connected: false,
  })
  assert.deepEqual((await invoke(env, second, 'delivery_targets_list', {})).available, ['email'])
  await assert.rejects(invoke(env, second, 'delivery_targets_choose', choice), { code: 'CONNECT_REQUIRED' })
  await assert.rejects(invoke(env, member, 'delivery_targets_list', { member_email: owner.email }), {
    code: 'INVALID_INPUT',
  })
  await assert.rejects(invoke(env, member, 'delivery_targets_choose', { ...choice, chatId: 'room' }), {
    code: 'INVALID_INPUT',
  })
  await assert.rejects(invoke(env, { ...member, scopes: ['work:read'] }, 'delivery_targets_choose', choice), {
    code: 'FORBIDDEN',
  })
  await invoke(env, member, 'delivery_targets_choose', choice, 'choose-chat')
  const schedule = await invoke(env, member, 'schedules_list', {})
  assert.equal(schedule.active, false)
  assert.equal(schedule.destination.effective, 'discord')
  assert.deepEqual(schedule.destination, await read())
  await invoke(env, member, 'delivery_targets_choose', { channel: 'email' })
  assert.equal((await invoke(env, member, 'delivery_targets_choose', choice, 'choose-chat')).replayed, true)
  assert.equal((await read()).preferred, 'email')
  await invoke(env, member, 'delivery_targets_choose', choice)
  routes.discord.chatId = crypto.randomUUID()
  configure()
  assert.equal((await read()).effective, 'unavailable')
  assert.deepEqual((await read()).available, ['email', 'zalo_personal'])
  await invoke(env, owner, 'delivery_targets_set', grant)
  assert.equal((await read()).preferred, 'email')
  await invoke(env, member, 'delivery_targets_choose', choice)
  await invoke(env, owner, 'delivery_targets_set', { ...grant, enabled: false })
  assert.deepEqual((await read()).available, ['email', 'zalo_personal'])
  await invoke(env, owner, 'delivery_targets_set', grant)
  assert.equal((await read()).preferred, 'email')
  await invoke(env, member, 'delivery_targets_choose', { channel: 'zalo_personal' })
  await invoke(env, owner, 'delivery_targets_set', { member_email: member.email, enabled: false })
  assert.deepEqual((await read()).available, ['email'])
  await invoke(env, owner, 'delivery_targets_set', grant)
  await invoke(env, member, 'delivery_targets_choose', choice)
  await env.DB.exec("UPDATE memberships SET active=0 WHERE org_id='first' AND user_id='member'")
  await assert.rejects(read(), { code: 'NOT_FOUND' })
  await env.DB.exec("UPDATE memberships SET active=1 WHERE org_id='first' AND user_id='member'")
  assert.deepEqual((await read()).available, ['email'])
})

test('malformed, ambiguous or group configuration cannot grant a private route', async () => {
  const { env, owner, member } = await setup()
  const route = dm('trusted-channel')
  const grant = { member_email: member.email, enabled: true, channel: 'discord' }
  for (const entry of [
    { discord: { ...route, kind: 'group' } },
    { discord: { ...route, url: 'http://gateway.example.org/v1/webhooks/message' } },
    { discord: { ...route, url: route.url + '?recipient=group' } },
    { ...route, discord: route },
    { ...route, dewee: route },
    { dewee: { ...route, discord: route } },
    { unlabelled: route },
  ]) {
    env.DEWEE_DESTINATIONS = JSON.stringify({ first: { member: entry } })
    await assert.rejects(invoke(env, owner, 'delivery_targets_set', grant), { code: 'CONNECT_REQUIRED' })
    await assert.rejects(invoke(env, owner, 'delivery_targets_set', { ...grant, channel: 'dewee' }), {
      code: 'CONNECT_REQUIRED',
    })
  }
  env.DEWEE_DESTINATIONS = '{'
  await assert.rejects(invoke(env, owner, 'delivery_targets_set', grant), { code: 'CONNECT_REQUIRED' })
  await env.DB.exec("INSERT INTO feature_overrides VALUES('first','schedules',0)")
  await assert.rejects(invoke(env, member, 'delivery_targets_choose', { channel: 'email' }), {
    code: 'FEATURE_DISABLED',
  })
})
