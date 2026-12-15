import assert from 'node:assert/strict'
import { test } from 'node:test'
import { invoke } from '../src/catalog.js'
import { dueEvent, wakeWorkspace } from './reminder-wake-fixture.js'

test('a due task wakes a restricted agent and sends one fresh private DM after competing calls', async (t) => {
  const { env, member, arm, task, tick, calls, email } = await wakeWorkspace(t)
  const client = await arm()
  const discovered = await client.rpc('events/list')
  assert.deepEqual(
    discovered.events.map((event: { name: string }) => event.name),
    [dueEvent],
  )
  const { tools } = await client.rpc('tools/list')
  assert.deepEqual(tools.map((tool: { name: string }) => tool.name).sort(), [
    'reminder_check',
    'reminder_notify',
  ])

  const { cursor, events } = await client.poll(null)
  assert.deepEqual(events, [])
  const deadline = await task('Rehearse gala lighting')
  await Promise.all([tick(), tick()])
  assert.equal(calls.length, 0)
  assert.deepEqual(email, [])

  const admitted = await client.poll(cursor)
  assert.equal(admitted.events.length, 1)
  const { name, data } = admitted.events[0]
  const { reminder_id } = data
  assert.equal(name, dueEvent)
  assert.deepEqual(data, { reminder_id })
  assert.notEqual(reminder_id, deadline.ref)
  const repeated = await client.poll(cursor)
  assert.deepEqual(
    repeated.events.map((event: { data: object }) => event.data),
    [data],
  )
  assert.deepEqual((await client.poll(admitted.cursor)).events, [])

  assert.notEqual((await client.notify(reminder_id, 'unchecked')).status, 'accepted')
  const checked = await client.check(reminder_id)
  assert.equal(checked.status, 'ready')
  assert.equal(checked.progress, 0)
  assert.equal(checked.revision, 'v1')
  assert.equal((await client.check(reminder_id)).revision, 'v1')
  assert.equal((await client.notify(reminder_id, '[REDACTED]')).status, 'stale')
  for (const privateValue of [
    client.route.ref,
    member.email,
    deadline.title,
    'Unrelated confidential task details',
  ]) {
    assert.ok(!JSON.stringify(checked).includes(privateValue))
  }
  await invoke(env, member, 'tasks_update', {
    task_ref: deadline.ref,
    expected_version: deadline.version,
    progress: 62,
    note: 'Private progress note for the project manager',
  })
  assert.notEqual((await client.notify(reminder_id, checked.revision)).status, 'accepted')
  assert.equal(calls.length, 0)

  const fresh = await client.check(reminder_id)
  assert.equal(fresh.status, 'ready')
  assert.equal(fresh.progress, 62)
  assert.equal(fresh.revision, 'v2')
  assert.equal((await client.notify(reminder_id, checked.revision)).status, 'stale')
  assert.doesNotMatch(JSON.stringify(fresh), /Private progress note for the project manager/)
  const outcomes = await Promise.all([
    client.notify(reminder_id, fresh.revision),
    client.notify(reminder_id, fresh.revision),
  ])
  assert.ok(outcomes.some((outcome) => outcome.status === 'accepted'))
  await client.notify(reminder_id, fresh.revision)
  await tick(6)
  assert.equal(calls.length, 1)
  assert.equal(calls[0].ref, client.route.ref)
  assert.match(calls[0].content, /Rehearse gala lighting/)
  assert.match(calls[0].content, /62\s*%/)
  assert.deepEqual(email, [])
})

test('two companies can wake the same member independently without sharing events or destinations', async (t) => {
  const { arm, task, tick, calls } = await wakeWorkspace(t)
  const first = await arm('first')
  const second = await arm('second')
  assert.notEqual(first.route.binding, second.route.binding)
  const firstStart = await first.poll(null)
  const secondStart = await second.poll(null)
  await task('Check lighting order', 'first')
  await task('Approve video cut', 'second')
  await tick()
  const [a, b] = await Promise.all([first.poll(firstStart.cursor), second.poll(secondStart.cursor)])
  assert.equal(a.events.length, 1)
  assert.equal(b.events.length, 1)
  const firstId = a.events[0].data.reminder_id
  const secondId = b.events[0].data.reminder_id
  assert.notEqual(firstId, secondId)
  const foreign = await second.poll(firstStart.cursor)
  assert.deepEqual(foreign.events, [])
  assert.equal(foreign.truncated, true)
  assert.notEqual((await second.check(firstId)).status, 'ready')
  const checks = await Promise.all([first.check(firstId), second.check(secondId)])
  assert.deepEqual(
    checks.map((check) => check.status),
    ['ready', 'ready'],
  )
  assert.notEqual((await second.notify(firstId, checks[0].revision)).status, 'accepted')
  assert.equal(calls.length, 0)
  const sent = await Promise.all([
    first.notify(firstId, checks[0].revision),
    second.notify(secondId, checks[1].revision),
  ])
  assert.deepEqual(
    sent.map((result) => result.status),
    ['accepted', 'accepted'],
  )
  assert.equal(calls.length, 2)
  for (const [route, own, other] of [
    [first.route, 'Check lighting order', 'Approve video cut'],
    [second.route, 'Approve video cut', 'Check lighting order'],
  ] as const) {
    const message = calls.find((call) => call.ref === route.ref)
    assert.ok(message)
    assert.ok(message.content.includes(own))
    assert.ok(!message.content.includes(other))
  }
})

test('a prior check cannot authorize delivery after completion, reassignment or pause', async (t) => {
  const { env, owner, member, arm, task, tick, calls, email } = await wakeWorkspace(t)
  const client = await arm()
  let { cursor } = await client.poll(null)
  const changes = [
    [
      'Completed work',
      (ref: string, version: number) =>
        invoke(env, member, 'tasks_complete', {
          task_ref: ref,
          expected_version: version,
        }),
    ],
    [
      'Reassigned work',
      (ref: string, version: number) =>
        invoke(env, owner, 'tasks_assign', {
          task_ref: ref,
          expected_version: version,
          assignee_ref: 'owner',
        }),
    ],
    ['Paused reminders', () => invoke(env, member, 'schedules_pause', { paused: true })],
  ] as const
  for (const [title, change] of changes) {
    const current = await task(title)
    await tick()
    const queued = await client.poll(cursor)
    assert.equal(queued.events.length, 1, title)
    cursor = queued.cursor
    const { reminder_id } = queued.events[0].data
    const before = await client.check(reminder_id)
    assert.equal(before.status, 'ready', title)
    await change(current.ref, current.version)
    assert.notEqual((await client.notify(reminder_id, before.revision)).status, 'accepted', title)
    assert.notEqual((await client.check(reminder_id)).status, 'ready', title)
  }
  assert.equal(calls.length, 0)
  assert.deepEqual(email, [])
})

test('the grace-period fallback keeps the private pin without replaying an unconfirmed transport attempt', async (t) => {
  const { env, member, arm, task, tick, calls, email, behavior } = await wakeWorkspace(t)
  const client = await arm()
  const { cursor } = await client.poll(null)
  await task('Arrange venue pickup')
  await tick()
  const queued = await client.poll(cursor)
  assert.equal(queued.events.length, 1)
  const { reminder_id } = queued.events[0].data
  const checked = await client.check(reminder_id)
  assert.equal(checked.status, 'ready')
  await tick(4)
  assert.equal(calls.length, 0)

  behavior.delivery = 'interrupted'
  await Promise.all([tick(6), tick(6)])
  assert.equal(calls.length, 1)
  assert.equal(calls[0].ref, client.route.ref)
  assert.match(calls[0].content, /Arrange venue pickup/)
  const { deliveries } = await invoke(env, member, 'deliveries_status', {})
  assert.equal(deliveries[0].id, calls[0].id)
  assert.equal(deliveries[0].status, 'unknown')

  behavior.delivery = 'sent'
  assert.notEqual((await client.notify(reminder_id, checked.revision)).status, 'accepted')
  await tick(20)
  assert.equal(calls.length, 1)
  assert.deepEqual(email, [])
})

test('a lost private pin never redirects a pending occurrence to email on a later retry', async (t) => {
  const { env, member, arm, task, tick, calls, email } = await wakeWorkspace(t)
  const client = await arm()
  const { cursor } = await client.poll(null)
  await task('Only this chat')
  await tick()
  const event = (await client.poll(cursor)).events[0].eventId
  const checked = await client.check(event)
  assert.equal(checked.status, 'ready')
  await invoke(env, member, 'delivery_targets_choose', { channel: 'email' })
  await tick(6)
  await tick(10)
  assert.notEqual((await client.notify(event, checked.revision)).status, 'accepted')
  assert.deepEqual(email, [])
  assert.equal(calls.length, 0)
  await task('A new occurrence follows the current selection')
  await tick(11)
  assert.equal(email.length, 1)
  assert.doesNotMatch(email[0], /Only this chat/)
})

test('reconnecting the same verified chat keeps its subscription and losing membership removes it', async (t) => {
  const { env, member, arm, task, tick } = await wakeWorkspace(t)
  const client = await arm()
  const { cursor } = await client.poll(null)
  assert.equal((await client.reconnect()).structuredContent.state, 'active')
  assert.equal((await invoke(env, member, 'schedules_list', {})).agent_review, true)
  await task('Re-check after reconnect')
  await tick()
  assert.equal((await client.poll(cursor)).events.length, 1)
  await env.DB.exec("UPDATE memberships SET active=0 WHERE user_id='member' AND org_id='first'")
  assert.equal((await client.request('events/list')).status, 401)
  assert.equal(await env.DB.prepare('SELECT COUNT(*) AS n FROM reminder_wake_connections').first('n'), 0)
})
