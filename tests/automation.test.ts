import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Hono } from 'hono'
import { AppError, type Actor, type Env, digest } from '../src/shared.js'
import { automationTools, automationRoutes, runScheduled } from '../src/automation/index.js'
import { setup } from './fixtures.js'

async function workspace() {
  const state = await setup()
  const { env, owner } = state
  await env.DB.exec(`
    INSERT INTO teams (id,org_id,name) VALUES('crew','first','Production');
    INSERT INTO team_members VALUES('first','crew','member');
    INSERT INTO projects (id,org_id,name,team_id) VALUES('stage','first','Stage','crew');
    INSERT INTO tasks(id,org_id,project_id,title,assignee_id,due_at)
    VALUES('show','first','stage','Rehearsal','member','2030-06-17T04:00:00.000Z');
  `)
  async function run(name: string, args: object, actor: Actor = owner) {
    const tool = automationTools[name]
    return tool.run(env, actor, tool.input.parse(args))
  }
  function http(actor: Actor, path: string, init?: RequestInit) {
    const app = new Hono<{ Bindings: Env; Variables: { actor: Actor } }>()
    app.onError((error, c) =>
      c.text(
        error instanceof AppError ? error.code : 'ERROR',
        error instanceof AppError ? (error.status as 400) : 500,
      ),
    )
    app.use('*', async (c, next) => {
      c.set('actor', actor)
      await next()
    })
    app.route('/v1', automationRoutes)
    return app.request(path, init, env)
  }
  return { ...state, run, http }
}

test('only opted-in members receive each brief and deadline event once, even with concurrent ticks', async () => {
  const { env, run, member } = await workspace()
  const outbox: string[] = []
  env.EMAIL_TRANSPORT = async (to, _subject, text) => {
    assert.equal(to, member.email)
    outbox.push(text)
  }
  const tick = (hour: string) => runScheduled(env, new Date('2030-06-17T' + hour + ':00Z'))
  await tick('01:30')
  assert.equal(outbox.length, 0)
  await run('schedules_set', {}, member)
  await tick('00:30')
  assert.equal(outbox.length, 0)
  await Promise.all([tick('01:30'), tick('01:30')])
  assert.equal(outbox.length, 1)
  assert.match(outbox[0], /Rehearsal/)
  await Promise.all([tick('02:00'), tick('02:00')])
  await tick('02:01')
  await tick('04:01')
  await tick('04:02')
  assert.equal(outbox.length, 3)
  assert.deepEqual(
    (await run('deliveries_status', {}, member)).deliveries.map((row: any) => row.kind),
    ['overdue', 'upcoming', 'brief'],
  )
  await env.DB.exec("UPDATE tasks SET due_at='2030-06-17T06:00:00.000Z'")
  await tick('04:05')
  assert.equal(outbox.length, 4)
  await env.DB.exec("UPDATE tasks SET status='done'")
  await tick('06:01')
  assert.equal(outbox.length, 4)
})

test('snooze, revocation, feature pause, personal pause and archived project stop dispatch', async () => {
  const { env, run, member } = await workspace()
  const outbox: string[] = []
  env.EMAIL_TRANSPORT = async (to) => {
    outbox.push(to)
  }
  const tick = () => runScheduled(env, new Date('2030-06-17T02:01:00Z'))
  await run('schedules_set', {}, member)
  await run('reminders_snooze', { task_ref: 'show', until: '2030-06-17T03:00:00Z' }, member)
  await tick()
  await env.DB.exec("DELETE FROM snoozes; UPDATE memberships SET active=0 WHERE user_id='member'")
  await tick()
  await env.DB.exec("UPDATE memberships SET active=1; INSERT INTO feature_overrides VALUES('first','schedules',0)")
  await tick()
  await env.DB.exec('DELETE FROM feature_overrides; UPDATE projects SET archived=1')
  await tick()
  await env.DB.exec('UPDATE projects SET archived=0')
  await run('schedules_pause', {}, member)
  await tick()
  await run('schedules_pause', { paused: false }, member)
  await env.DB.exec("INSERT INTO acl_entries VALUES('first','project','stage','user','member','deny')")
  await tick()
  assert.equal(outbox.length, 0)
  await env.DB.exec('DELETE FROM acl_entries')
  await tick()
  assert.equal(outbox.length, 2)
})

test('unknown deliveries are held for reconciliation and cannot be redirected by tool arguments', async () => {
  const { env, run, member } = await workspace()
  await assert.rejects(run('delivery_targets_set', { member_email: member.email, enabled: true }), {
    code: 'CONNECT_REQUIRED',
  })
  await assert.rejects(run('delivery_targets_set', { member_email: member.email, enabled: false }, member), {
    code: 'FORBIDDEN',
  })
  await assert.rejects(
    run('delivery_targets_set', { member_email: member.email, enabled: true, url: 'https://example.org/' }),
  )
  await run('schedules_set', {}, member)
  let attempts = 0
  env.EMAIL_TRANSPORT = async () => {
    attempts++
    throw new Error('Transport interrupted')
  }
  await runScheduled(env, new Date('2030-06-17T01:30:00Z'))
  await runScheduled(env, new Date('2030-06-17T01:50:00Z'))
  assert.equal(attempts, 1)
  assert.equal((await run('deliveries_status', {}, member)).deliveries[0].status, 'unknown')
})

test('private attachment lifecycle checks bytes, owner, scopes, source ACL and tenant at download', async () => {
  const { env, owner, member, other, run, http } = await workspace()
  const body = 'tài liệu',
    mime = 'text/plain',
    data = {
      kind: 'task',
      ref: 'show',
      name: 'Kế hoạch.txt',
      mime,
      size: new TextEncoder().encode(body).length,
      sha256: await digest(body),
    }
  const { file_ref, upload_path } = await run('files_prepare_upload', data, member)
  const put = (payload: string) => ({ method: 'PUT', headers: { 'Content-Type': mime }, body: payload })
  await assert.rejects(run('files_finalize', { file_ref }, member), { code: 'NOT_FOUND' })
  assert.equal((await http(owner, upload_path, put(body))).status, 404)
  assert.equal((await http(member, upload_path, put(body + 'x'))).status, 422)
  assert.equal((await http(member, upload_path, put(body.replace('t', 'x')))).status, 422)
  assert.equal((await http(member, upload_path, put(body))).status, 200)
  assert.equal((await http(member, upload_path, put(body))).status, 404)
  await run('files_finalize', { file_ref }, member)
  const { download_path } = await run('files_open', { file_ref }, owner)
  const response = await http(owner, download_path)
  assert.equal(await response.text(), body)
  assert.match(response.headers.get('cache-control')!, /no-store/)
  assert.equal((await http(other, download_path)).status, 404)
  assert.equal((await http({ ...member, scopes: [] }, download_path)).status, 404)
  const source = { kind: 'task', ref: 'show' }
  const mine = await run('files_list', source, member)
  assert.equal(mine.files.length, 1)
  assert.equal(mine.files[0].can_version, true)
  const ownerFiles = await run('files_list', source, owner)
  assert.equal(ownerFiles.can_upload, true)
  assert.equal(ownerFiles.files[0].can_version, false)
  const readOnly = await run('files_list', source, { ...member, scopes: ['work:read'] })
  assert.equal(readOnly.can_upload, false)
  assert.equal(readOnly.files[0].can_version, false)
  await env.DB.prepare("INSERT INTO file_links VALUES('first',?,'project','stage')").bind(file_ref).run()
  const secondary = await run('files_list', { kind: 'project', ref: 'stage' }, member)
  assert.equal(secondary.can_upload, false)
  assert.equal(secondary.files[0].can_version, false)
  const version = await run('files_prepare_upload', { ...data, version_of: file_ref }, member)
  assert.equal((await http(member, version.upload_path, put(body))).status, 200)
  assert.equal((await run('files_finalize', { file_ref: version.file_ref }, member)).version, 2)
  await env.DB.exec('DELETE FROM team_members')
  assert.equal((await http(member, download_path)).status, 404)
  await env.DB.exec("INSERT INTO feature_overrides VALUES('first','files',0)")
  assert.equal((await http(owner, download_path)).status, 403)
})

test('CSV confirmation, source replay, formula escaping and download revocation', async () => {
  const { env, run, http, owner, member, other } = await workspace()
  const kind = 'customers'
  const { header } = await run('imports_template', { kind })
  const args = { kind, source: 'studio', csv: '\uFEFF' + header + '\r\nc1,"Sao, Mai",company,,,,"=2+2",Follow up' }
  await assert.rejects(run('imports_preview', args, member), { code: 'FORBIDDEN' })
  const preview = await run('imports_preview', args)
  assert.equal(preview.create, 1)
  const { job_ref, digest } = preview
  await assert.rejects(run('imports_apply', { job_ref, digest: '0'.repeat(64) }), { code: 'STALE_PREVIEW' })
  await assert.rejects(run('imports_apply', { job_ref, digest }, other), { code: 'NOT_FOUND' })
  assert.equal((await run('imports_apply', { job_ref, digest })).created, 1)
  assert.equal((await run('imports_apply', { job_ref, digest })).created, 0)
  const replay = await run('imports_preview', args)
  assert.equal(replay.skipped, 1)
  assert.equal(replay.create, 0)
  assert.equal(
    (await run('imports_preview', { ...args, csv: args.csv.replace('Follow up', 'Call') })).errors[0].code,
    'SOURCE_CONFLICT',
  )
  const exported = await run('exports_create', { kind })
  assert.equal(exported.row_count, 1)
  assert.equal((await http(other, exported.download_path)).status, 404)
  const csv = await (await http(owner, exported.download_path)).text()
  assert.match(csv, /"Sao, Mai"/)
  assert.match(csv, /"'=2\+2"/)
  assert.match(csv, /"studio","c1"/)
  await env.DB.exec("INSERT INTO acl_entries SELECT org_id,'customer',id,'user','owner','deny' FROM customers")
  assert.equal((await http(owner, exported.download_path)).status, 409)
})

test('importing the CSV templates in order preserves relationships and never grants a role from input', async () => {
  const { env, run, http, owner } = await workspace()
  async function stage(kind: string, rows: string[]) {
    const { header } = await run('imports_template', { kind })
    return run('imports_preview', { kind, source: 'crm', csv: [header, ...rows].join('\n') })
  }
  const batches: [string, string[]][] = [
    ['members', ['m1,producer@example.org']],
    ['customers', ['c1,Sao Mai,company,,,,,']],
    ['projects', ['p1,Broadcast,Production,@c1,']],
    ['tasks', ['t1,Design,@p1,,member,,,2030-12-01,', 't2,Lighting,@p1,@t1,member,,,,']],
    ['relations', ['r1,task,@t2,customer,@c1,deliverable']],
  ]
  for (const [kind, rows] of batches) {
    const preview = await stage(kind, rows)
    assert.equal(preview.valid, true, JSON.stringify(preview.errors))
    const { job_ref, digest } = preview
    const { created } = await run('imports_apply', { job_ref, digest })
    assert.equal(created, rows.length)
    const exported = await run('exports_create', { kind })
    const res = await http(owner, exported.download_path)
    assert.equal(res.status, 200)
    assert.ok((await res.text()).includes(rows[0].split(',')[1]))
  }
  assert.equal(await env.DB.prepare('SELECT role FROM invites').first('role'), 'member')
  assert.equal(
    await env.DB.prepare("SELECT count(*) total FROM memberships WHERE org_id='first'").first('total'),
    2,
  )
  assert.equal(
    await env.DB.prepare(
      "SELECT a.title FROM tasks a JOIN tasks b ON a.id=b.parent_id WHERE b.title='Lighting'",
    ).first('title'),
    'Design',
  )
  await assert.rejects(
    run('imports_preview', {
      kind: 'members',
      source: 'crm',
      csv: 'external_id,email,role\nm2,admin@example.org,admin',
    }),
    { code: 'INVALID_HEADERS' },
  )
  const errors = await stage('members', ['m2,x@example.org', 'm3,x@example.org', 'm4,invalid'])
  assert.deepEqual(
    errors.errors.map((e: any) => e.row),
    [3, 4],
  )
  const pending = await stage('projects', ['p2,Launch,Production,@c1,'])
  await run('jobs_cancel', { job_ref: pending.job_ref })
  await assert.rejects(run('imports_apply', { job_ref: pending.job_ref, digest: pending.digest }), {
    code: 'STALE_PREVIEW',
  })
})

test('personal weekend quiet hours and an explicit show day are respected', async () => {
  const { env, run, member } = await workspace()
  const outbox: string[] = []
  env.EMAIL_TRANSPORT = async (to) => {
    outbox.push(to)
  }
  await run('schedules_set', {}, member)
  await runScheduled(env, new Date('2030-06-22T01:31:00Z'))
  assert.equal(outbox.length, 0)
  await run('schedules_workday', { project_ref: 'stage', date: '2030-06-22', enabled: true })
  await runScheduled(env, new Date('2030-06-22T01:32:00Z'))
  assert.equal(outbox.length, 2)
  await env.DB.exec("UPDATE tasks SET due_at='2030-06-22T12:00:00Z'")
  await runScheduled(env, new Date('2030-06-22T11:30:00Z'))
  assert.equal(outbox.length, 2)
})
