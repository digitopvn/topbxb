import { test } from 'node:test'
import assert from 'node:assert/strict'
import { invoke } from '../src/catalog.js'
import { runScheduled } from '../src/automation/scheduler.js'
import { setup } from './fixtures.js'
import { wakeWorkspace } from './reminder-wake-fixture.js'

test('a private reply finds the current assignment in its own company, then asks once for an updated check', async (t) => {
  const { env, member, arm, task, tick, calls, personal, email } = await wakeWorkspace(t)
  const a = await arm()
  const b = await arm('second')
  const one = await a.poll(null)
  const two = await b.poll(null)
  const first = await task('Duyệt kịch bản')
  const second = await task('Duyệt kịch bản', 'second')
  await tick()
  for (const [service, start] of [
    [a, one],
    [b, two],
  ] as const) {
    const { events } = await service.poll(start.cursor)
    assert.equal(events.length, 1)
    const id = events[0].eventId
    const check = await service.check(id)
    assert.doesNotMatch(JSON.stringify(check), /Campaign|Duyệt/)
    assert.equal((await service.notify(id, check.revision)).status, 'accepted')
  }
  assert.match(calls.find((c) => c.ref === a.route.ref)!.content, /Campaign A · Duyệt kịch bản/)
  assert.match(calls.find((c) => c.ref === b.route.ref)!.content, /Campaign B · Duyệt kịch bản/)
  assert.equal((await personal('deliveries_status', {})).deliveries[0].task, undefined)
  const history = async (org = 'first') =>
    (await personal('deliveries_status', { include_task: true }, org)).deliveries
  const reply = (await history())[0].task
  assert.equal(reply.ref, first.ref)
  assert.equal((await history('second'))[0].task.ref, second.ref)
  assert.equal(reply.project_name, 'Campaign A')
  assert.equal(reply.version, 1)
  const cursor = (await a.poll(null)).cursor
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() })
  const until = new Date(Date.now() + 30 * 60_000).toISOString()
  const args = { task_ref: reply.ref, until, remind: true, idempotency_key: crypto.randomUUID() }
  const receipt = await personal('reminders_snooze', args)
  assert.equal(receipt.channel, 'discord')
  await personal('reminders_snooze', args)
  await personal('tasks_update', {
    task_ref: reply.ref,
    expected_version: reply.version,
    progress: 80,
    blocker: 'Chờ khách duyệt',
  })
  await tick(29)
  assert.equal((await a.poll(cursor)).events.length, 0)
  t.mock.timers.tick(31 * 60_000)
  await Promise.all([tick(31), tick(31)])
  const next = await a.poll(cursor)
  assert.equal(next.events.length, 1)
  const id = next.events[0].eventId
  const check = await a.check(id)
  assert.equal(check.progress, 80)
  assert.equal(check.state, 'blocked')
  assert.equal((await a.notify(id, check.revision, 'unblock')).status, 'accepted')
  await tick(32)
  assert.equal((await a.poll(next.cursor)).events.length, 0)
  assert.equal(calls.length, 3)
  assert.match(calls[2].content, /Campaign A · Duyệt kịch bản/)
  assert.match(calls[2].content, /80%/)
  assert.equal(calls[2].ref, a.route.ref)
  assert.deepEqual(email, [])
  const latest = (await history())[0].task
  assert.equal(latest.version, 2)
  await personal('tasks_complete', { task_ref: latest.ref, expected_version: latest.version })
  assert.ok((await history()).every((d: any) => !d.task && !d.task_id))
  assert.equal((await invoke(env, { ...member, orgId: 'second' }, 'my_day', {})).items[0].progress, 0)
})

test('a requested follow-up respects quiet hours, replacement, task lifecycle and an overlapping deadline', async () => {
  const { env, member } = await setup()
  await env.DB.exec(`INSERT INTO teams(id,org_id,name) VALUES('crew','first','Stage');
    INSERT INTO team_members VALUES('first','crew','member');
    INSERT INTO projects(id,org_id,name,team_id) VALUES('p','first','Gala','crew');
    INSERT INTO tasks(id,org_id,project_id,assignee_id,title) VALUES('a','first','p','member','Âm thanh');
  `)
  const out: string[] = []
  env.EMAIL_TRANSPORT = async (_, __, body) => {
    out.push(body)
  }
  const tick = (clock: string) => runScheduled(env, new Date('2030-06-17T' + clock + ':00+07:00'))
  const set = (time: string, remind = true) =>
    invoke(env, member, 'reminders_snooze', {
      task_ref: 'a',
      until: '2030-06-17T' + time + ':00+07:00',
      remind,
    })
  await assert.rejects(set('09:00'), { code: 'SCHEDULE_INACTIVE' })
  await invoke(env, member, 'schedules_set', { brief_at: '17:00' })
  await set('07:30')
  await tick('07:30')
  assert.equal(out.length, 0)
  await tick('08:00')
  await tick('08:01')
  assert.equal(out.length, 1)
  await set('08:15')
  await set('08:30')
  await tick('08:15')
  assert.equal(out.length, 1)
  await tick('08:30')
  await tick('08:31')
  assert.equal(out.length, 2)
  await set('09:00')
  await set('09:15', false)
  await tick('09:16')
  assert.equal(out.length, 2)
  await set('09:30')
  await env.DB.exec("UPDATE tasks SET status='done'; UPDATE tasks SET status='todo'")
  await tick('09:31')
  assert.equal(out.length, 2)
  await env.DB.exec("UPDATE tasks SET due_at='2030-06-17T04:00:00.000Z'")
  await set('10:00')
  await env.DB.exec("UPDATE tasks SET due_at='2030-06-17T04:05:00.000Z'")

  await tick('09:59')
  assert.equal(out.length, 2)
  await tick('10:00')
  await tick('10:05')
  assert.equal(out.length, 3)
  await set('11:15')
  await tick('11:15')
  await tick('11:16')
  assert.equal(out.length, 4)
  await env.DB.exec('UPDATE tasks SET assignee_id=NULL')
  const result = await invoke(env, member, 'deliveries_status', { include_task: true })
  assert.doesNotMatch(JSON.stringify(result), /Gala|Âm thanh|task_id|occurrence/)
})

test('only an explicit new request can follow a lost receipt and moving the due date does not replay it', async () => {
  const { env, member } = await setup()
  await env.DB.exec(`INSERT INTO teams(id,org_id,name) VALUES('t','first','Studio');
    INSERT INTO team_members VALUES('first','t','member');
    INSERT INTO projects(id,org_id,name,team_id) VALUES('p','first','Launch','t');
    INSERT INTO tasks(id,org_id,project_id,assignee_id,title,due_date)
       VALUES('t','first','p','member','Trailer','2030-06-12');`)
  const call = (name: string, args: object) => invoke(env, member, name, args)
  const run = (time: string) => runScheduled(env, new Date('2030-06-17T' + time + ':00+07:00'))
  let sends = 0
  env.EMAIL_TRANSPORT = async () => {
    if (++sends === 1) throw new Error('delivery uncertain')
  }
  await call('schedules_set', { brief_at: '17:00' })
  await run('09:00')
  await run('09:10')
  assert.equal(sends, 1)
  await call('reminders_snooze', { task_ref: 't', until: '2030-06-17T09:30:00+07:00', remind: true })
  await run('09:31')
  await run('09:32')
  assert.deepEqual(
    (await call('deliveries_status', {})).deliveries.map((d: any) => d.status),
    ['accepted', 'unknown'],
  )
  await env.DB.exec('UPDATE tasks SET due_date=NULL')
  await run('10:00')
  assert.equal(sends, 2)
})

test('an older claim cannot consume a later request or retry after its replacement', async (t) => {
  const { env, member, task, tick, personal, email } = await wakeWorkspace(t)
  const offset = new Date().getUTCHours() - 12
  await invoke(env, member, 'schedules_set', {
    timezone: offset > 0 ? 'Etc/GMT+' + offset : 'Etc/GMT' + offset,
    quiet_end: '00:00',
    brief_at: '22:00',
    quiet_start: '23:59',
    weekends: true,
  })
  const items = await Promise.all(['Late receipt', 'Retryable', 'Disconnected'].map((name) => task(name)))
  const stamp = new Date().toISOString()
  const until = new Date(Date.now() + 5 * 60_000).toISOString()
  for (const [i, row] of items.entries()) {
    await env.DB.prepare(
      `INSERT INTO deliveries(id,org_id,user_id,kind,occurrence,channel,status,updated_at,retry_at,wake_ref)
      SELECT id,org_id,assignee_id,'overdue',json_array(id,due_at,due_date,timezone),'discord',?,?,?,?
      FROM tasks WHERE org_id=? AND id=?`,
    )
      .bind(
        i === 2 ? 'cancelled' : 'sending',
        stamp,
        stamp,
        i === 2 ? 'retired' : null,
        member.orgId,
        row.ref,
      )
      .run()
    await personal('reminders_snooze', { task_ref: row.ref, until, remind: true })
  }
  await env.DB.prepare(
    `UPDATE deliveries SET status=CASE WHEN id=? THEN 'accepted' ELSE 'cancelled' END,
    updated_at=? WHERE status='sending'`,
  )
    .bind(items[0].ref, new Date(Date.parse(until) + 500).toISOString())
    .run()
  await tick(6)
  assert.equal(email.length, 3)
  await tick(7)
  assert.equal(email.length, 3)
  assert.equal(await env.DB.prepare('SELECT COUNT(*) n FROM reminder_followups').first('n'), 0)
})

test('a follow-up stays one claim when the due time moves during transport', async () => {
  const { env, member } = await setup()
  await env.DB.exec(`INSERT INTO teams(id,org_id,name) VALUES('t','first','Studio');
    INSERT INTO team_members VALUES('first','t','member');
    INSERT INTO projects(id,org_id,name,team_id) VALUES('p','first','Launch','t');
    INSERT INTO tasks(id,org_id,project_id,assignee_id,title,due_at)
      VALUES('t','first','p','member','Cut','2030-06-17T02:31:00.000Z')`)
  let start!: () => void, finish!: () => void
  const started = new Promise<void>((resolve) => {
    start = resolve
  })
  const receipt = new Promise<void>((resolve) => {
    finish = resolve
  })
  let calls = 0
  env.EMAIL_TRANSPORT = async () => {
    if (++calls > 1) return
    start()
    await receipt
  }
  await invoke(env, member, 'schedules_set', { brief_at: '17:00' })
  await invoke(env, member, 'reminders_snooze', {
    task_ref: 't',
    until: '2030-06-17T02:30:00.000Z',
    remind: true,
  })
  const tick = (minute: number) => runScheduled(env, new Date(Date.UTC(2030, 5, 17, 2, minute)))
  const first = tick(30)
  await Promise.race([
    started,
    first.then(() => {
      throw Error('First send did not start')
    }),
  ])
  try {
    await env.DB.exec("UPDATE tasks SET due_at='2030-06-17T02:32:00.000Z',version=version+1")
    await tick(31)
    await tick(32)
  } finally {
    finish()
    await first
  }
  assert.equal(calls, 1)
})
