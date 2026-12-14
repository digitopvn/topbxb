import assert from 'node:assert/strict'
import { test } from 'node:test'
import { dispatch } from '../src/automation/dispatch.js'
import { invoke } from '../src/catalog.js'
import { digest } from '../src/shared.js'
import { setup } from './fixtures.js'
import { listenHTTPS } from './reminder-receiver.js'
import { personalMcp, privateReceiver } from './private-reminder-gateway.js'

test('a repeated connect directs the member to recover the original offer in the same private chat', async (t) => {
  const { env, member } = await setup()
  const { offer, behavior } = await privateReceiver(t, env)
  const connect = await personalMcp(env, member)
  const { token, route } = offer('telegram')
  const args = { idempotency_key: 'same-offer' }
  assert.equal((await connect(token, args)).structuredContent.state, 'pending')
  for (const [lang, phrase] of [
    ['vi', 'nhắc việc danh sách'],
    ['en', 'reminders list'],
  ]) {
    const result = await connect(token, args, lang)
    assert.equal(result.structuredContent.replayed, true)
    assert.equal(result.structuredContent.channel, 'telegram')
    assert.ok(result.content[0].text.includes(phrase))
    assert.ok(!JSON.stringify(result).includes(route.ref.slice(0, 8)))
  }
  assert.equal(behavior.requests, 1)
})

test('registration normalizes the display label at Unicode boundaries while preserving company identity', async (t) => {
  const { env, member } = await setup()
  const { offer } = await privateReceiver(t, env)
  const connect = await personalMcp(env, member)
  const prefix = 'Công ty DPR Studio (R&D) + L’An '
  const tail = 'A'.repeat(79 - Array.from(prefix).length) + '𠮷'
  const name = 'Công ty 🔔/#DPR_Studio\n (R&D) + L’An ' + tail + ' extra'
  for (const [raw, label] of [
    [name, prefix + tail],
    ['✨🚀', 'TOPBXB'],
  ]) {
    await env.DB.prepare('UPDATE organizations SET name=? WHERE id=?').bind(raw, member.orgId).run()
    const { token, route } = offer()
    const result = await connect(token)
    assert.equal(result.structuredContent.company, label)
    assert.equal(route.company, label)
    assert.equal(route.binding, await digest(JSON.stringify([env.PUBLIC_URL, member.orgId, member.userId])))
  }
})

test('status denial keeps encrypted routes available for retrying unlink without forwarding to email', async (t) => {
  const { env, member } = await setup()
  const { offer, behavior } = await privateReceiver(t, env)
  const connect = await personalMcp(env, member)
  const run = (name: string, args = {}) => invoke(env, member, name, args)
  let emails = 0
  env.EMAIL_TRANSPORT = async () => {
    emails++
  }
  for (const [channel, state] of [
    ['discord', 'active'],
    ['telegram', 'paused'],
    ['zalo_personal', 'pending'],
  ]) {
    const { token, route } = offer(channel)
    await connect(token)
    if (state !== 'pending') {
      route.state = 'active'
      await run('delivery_targets_choose', { channel })
      await run('schedules_set')
    }
    route.state = state
    assert.equal((await run('delivery_targets_list')).private_routes[0].state, state)
    route.state = state === 'pending' ? 'expired' : 'revoked'
    const status = await run('delivery_targets_list')
    assert.equal(status.private_routes[0].state, 'unavailable')
    assert.equal(status.effective, 'unavailable')
    const sent = await dispatch(env, crypto.randomUUID(), async () => ({
      actor: member,
      content: 'Test',
    }))
    assert.equal(sent.status, 'failed')
    assert.equal(emails, 0)
    behavior.unlink = false
    await assert.rejects(run('reminders_unlink', { channel }), {
      code: 'UNLINK_PENDING',
    })
    behavior.unlink = true
    assert.equal((await run('reminders_unlink', { channel })).state, 'revoked')
    assert.equal((await run('delivery_targets_list')).private_routes, undefined)
  }
})

test('only an explicit refusal before dispatch retries the same delivery on another worker', async (t) => {
  const { env, member } = await setup()
  const { offer, behavior, calls } = await privateReceiver(t, env)
  const connect = await personalMcp(env, member)
  const { token, route } = offer()
  await connect(token)
  route.state = 'active'
  await invoke(env, member, 'delivery_targets_list', {})
  await invoke(env, member, 'delivery_targets_choose', { channel: 'discord' })
  await invoke(env, member, 'schedules_set', {})
  const send = async (id: string) => dispatch(env, id, async () => ({ actor: member, content: 'Private' }))
  behavior.wrongWorker = true
  const id = crypto.randomUUID()
  assert.equal((await send(id)).status, 'retry')
  assert.equal(behavior.refusedId, id)
  assert.equal(calls.length, 0)
  await invoke(env, member, 'schedules_pause', {})
  assert.equal((await send(id)).status, 'cancelled')
  assert.equal(calls.length, 0)
  await invoke(env, member, 'schedules_set', {})
  assert.equal((await send(id)).status, 'accepted')
  assert.deepEqual(
    calls.map((call) => call.id),
    [id],
  )
  behavior.delivery = 'unavailable'
  const next = crypto.randomUUID()
  assert.equal((await send(next)).status, 'unknown')
  assert.deepEqual(
    calls.map((call) => call.id),
    [id, next],
  )
})

test('a failed registration exposes only its stage and never saves a provider response', async (t) => {
  const { env, member } = await setup()
  const connect = await personalMcp(env, member)
  env.DEWEE_REMINDER_KEY = crypto.randomUUID()
  const paths: (string | undefined)[] = []
  let status = 0
  env.DEWEE_REMINDER_ORIGIN = await listenHTTPS(t, (req, res) => {
    paths.push(req.url)
    if (!status) return res.destroy()
    if (status === 307 && req.url !== '/private-other') res.setHeader('Location', '/private-other')
    res.writeHead(status).end('provider-private-marker')
  })
  for (const [http, code] of [
    [307, 'REMINDER_GATEWAY_REFUSED'],
    [403, 'REMINDER_GATEWAY_REFUSED'],
    [200, 'REMINDER_INVALID_RESPONSE'],
    [0, 'REMINDER_GATEWAY_UNREACHABLE'],
  ] as const) {
    status = http
    const result = await connect('dpr_' + 'y'.repeat(43))
    assert.equal(result.structuredContent.error.code, code)
    if (http === 307) assert.equal(result.structuredContent.error.details.gateway_status, http)
    assert.deepEqual([...new Set(paths)], ['/v1/private-reminders/register'])
    assert.ok(!JSON.stringify(result).includes('provider-private-marker'))
  }
  assert.equal(await env.DB.prepare('SELECT count(*) AS n FROM private_reminder_routes').first('n'), 0)
})
