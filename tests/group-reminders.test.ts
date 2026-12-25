import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import { runScheduled } from '../src/automation/index.js'
import { invoke } from '../src/catalog.js'
import { setup } from './fixtures.js'

type Sent = { headers: Record<string, string>; body: any }

async function workspace(t: TestContext) {
  const { env, owner, member, other } = await setup()
  const sent: Sent[] = []
  const reply = { status: 200 }
  const real = globalThis.fetch
  t.after(() => {
    globalThis.fetch = real
  })
  globalThis.fetch = async (_url, init) => {
    const body = JSON.parse(String(init!.body))
    sent.push({ headers: init!.headers as Record<string, string>, body })
    if (reply.status !== 200) return new Response(null, { status: reply.status })
    return Response.json({
      status: 'sent',
      call_id: crypto.randomUUID(),
      chat_id: body.chat_id,
      channel_name: body.channel_name,
    })
  }
  const route = (chatId: string) => ({
    url: 'https://gateway.example/v1/webhooks/message',
    token: 'secret',
    channel: 'zalo-main',
    chatId,
    kind: 'group',
  })
  env.DEWEE_GROUPS = JSON.stringify({ first: { production: route('g1') } })
  await env.DB.exec(`
    UPDATE organizations SET name='Saigon Events' WHERE id='first';
    INSERT INTO teams (id,org_id,name) VALUES('crew','first','Production');
    INSERT INTO team_members VALUES('first','crew','member');
    INSERT INTO projects (id,org_id,name,team_id) VALUES('show','first','Show','crew');
    INSERT INTO projects (id,org_id,name,team_id) VALUES('secret','first','Secret','crew');
    INSERT INTO tasks(id,org_id,project_id,title,assignee_id,due_date,status,blocker) VALUES
      ('late','first','show','Book venue','member','2030-06-01','blocked','private blocker text'),
      ('soon','first','show','Rehearsal @everyone','member','2030-06-12','todo',NULL),
      ('hidden','first','secret','Hidden task','member','2030-06-11','todo',NULL);
    INSERT INTO tasks(id,org_id,project_id,title,status) VALUES('done','first','show','Signed','done');
  `)
  const run = (name: string, args = {}, actor = owner) => invoke(env, actor, name, args)
  const set = () => run('group_reminders_set', { group: 'production', project_refs: ['Show'] })
  // 01:30 UTC is 08:30 in Vietnam. 2030-06-10 is a Monday.
  const tick = (at = '2030-06-10T01:30:00Z') => runScheduled(env, new Date(at))
  return { env, owner, member, other, sent, reply, run, set, tick, route }
}

test('a group receives only the projects and fields an admin granted, once a day', async (t) => {
  const { sent, run, set, tick } = await workspace(t)
  await tick()
  assert.equal(sent.length, 0)
  await set()
  await tick('2030-06-10T01:00:00Z')
  assert.equal(sent.length, 0)
  await tick()
  await tick('2030-06-10T01:31:00Z')
  assert.equal(sent.length, 1)
  const { body, headers } = sent[0]!
  assert.equal(body.peer_kind, 'group')
  assert.equal(body.chat_id, 'g1')
  assert.equal(headers.Authorization, 'Bearer secret')
  assert.match(body.content, /Saigon Events/)
  assert.match(body.content, /Show — xong 1\/3/)
  assert.match(body.content, /Quá hạn:\n• Book venue · member · 01\/06 · đang bị chặn/)
  assert.match(body.content, /7 ngày tới:\n• Rehearsal @\u200beveryone · member · 12\/06/)
  assert.doesNotMatch(body.content, /Hidden|Secret|private blocker|Signed/)
  const { items } = await run('group_reminders_list')
  assert.equal(items[0].last.status, 'accepted')
  assert.deepEqual(items[0].projects, ['Show'])
})

test('only company admins grant an audience, and preview matches without sending', async (t) => {
  const { env, member, other, sent, run, set } = await workspace(t)
  const args = { group: 'production', project_refs: ['Show'] }
  await assert.rejects(run('group_reminders_set', args, member), {
    code: 'FORBIDDEN',
  })
  await assert.rejects(run('group_reminders_preview', args, member), {
    code: 'FORBIDDEN',
  })
  await assert.rejects(run('group_reminders_set', args, other), {
    code: 'GROUP_NOT_CONFIGURED',
  })
  await assert.rejects(run('group_reminders_set', { ...args, group: 'sales' }), {
    code: 'GROUP_NOT_CONFIGURED',
  })
  env.DEWEE_GROUPS = JSON.stringify({
    second: { production: JSON.parse(env.DEWEE_GROUPS!).first.production },
  })
  await assert.rejects(run('group_reminders_set', args, other), {
    code: 'NOT_FOUND',
  })
  await assert.rejects(set(), { code: 'GROUP_NOT_CONFIGURED' })
  const preview = await run('group_reminders_preview', {
    project_refs: ['Show'],
  })
  assert.equal(preview.open, 2)
  assert.match(preview.text, /Book venue/)
  assert.equal(sent.length, 0)
})

test('a changed chat, a removed grant, a paused feature, weekends and a missed window stay silent', async (t) => {
  const { env, sent, run, set, tick, route } = await workspace(t)
  await set()
  await tick('2030-06-09T01:30:00Z') // Sunday
  await tick('2030-06-10T06:00:00Z') // past the morning window
  const configured = env.DEWEE_GROUPS
  env.DEWEE_GROUPS = JSON.stringify({
    first: { production: route('another') },
  })
  await tick()
  env.DEWEE_GROUPS = configured
  await run('features_set', { feature: 'tasks', enabled: false })
  await tick()
  await run('features_set', { feature: 'tasks', enabled: true })
  await run('group_reminders_remove', { group: 'production' })
  await tick()
  assert.equal(sent.length, 0)
})

test('a refused or uncertain send is not repeated, and a rate limit retries at most three times', async (t) => {
  const { sent, reply, run, set, tick } = await workspace(t)
  await set()
  reply.status = 500
  await tick()
  await tick('2030-06-10T01:50:00Z')
  assert.equal(sent.length, 1)
  assert.equal((await run('group_reminders_list')).items[0].last.status, 'unknown')
  reply.status = 429
  for (const time of ['01:30', '01:40', '01:55', '02:30']) await tick('2030-06-11T' + time + ':00Z')
  assert.equal(sent.length, 4)
  assert.equal(new Set(sent.slice(1).map((s) => s.headers['Idempotency-Key'])).size, 1)
  assert.equal((await run('group_reminders_list')).items[0].last.status, 'failed')
})

test('a group with nothing open gets no message', async (t) => {
  const { env, sent, run, set, tick } = await workspace(t)
  await set()
  await env.DB.exec("UPDATE tasks SET status='done' WHERE project_id='show'")
  await tick()
  assert.equal(sent.length, 0)
  assert.equal((await run('group_reminders_list')).items[0].last.status, 'empty')
})

test('a saved group is previewed with the caller’s own access, and edits need the current version', async (t) => {
  const { env, run, set } = await workspace(t)
  await set()
  await assert.rejects(set(), { code: 'VERSION_CONFLICT' })
  const args = { group: 'production', project_refs: ['Show'], expected_version: 1 }
  assert.equal((await run('group_reminders_set', args)).version, 2)
  await env.DB.exec(
    "INSERT INTO acl_entries(org_id,kind,entity_id,subject_type,subject_id,effect) VALUES('first','project','show','user','owner','deny')",
  )
  await assert.rejects(run('group_reminders_preview', { group: 'production' }), { code: 'NOT_FOUND' })
  assert.deepEqual((await run('group_reminders_list')).items[0].projects, [undefined])
  await run('features_set', { feature: 'tasks', enabled: false })
  await assert.rejects(run('group_reminders_preview', { group: 'production' }), { code: 'FEATURE_DISABLED' })
})

test('restricted tasks stay out, an open parent stays in, and a long project leaves room for the next', async (t) => {
  const { env, run } = await workspace(t)
  await env.DB.exec(`
    INSERT INTO tasks(id,org_id,project_id,title,due_date) VALUES('parent','first','show','Deliver event','2020-06-02');
    INSERT INTO tasks(id,org_id,project_id,parent_id,title,status) VALUES('child','first','show','parent','Part','done');
    INSERT INTO acl_entries(org_id,kind,entity_id,subject_type,subject_id,effect) VALUES('first','task','soon','user','member','deny');
  `)
  for (let i = 0; i < 80; i++)
    await env.DB.exec(
      `INSERT INTO tasks(id,org_id,project_id,title,due_date) VALUES('s${i}','first','secret','Prepare item number ${i} for the stage','2020-06-01')`,
    )
  const { text } = await run('group_reminders_preview', { project_refs: ['Secret', 'Show'] })
  assert.match(text, /Deliver event/)
  assert.doesNotMatch(text, /Rehearsal/)
  assert.match(text, /còn \d+ dòng nữa/)
  assert.ok(text.length <= 1800, String(text.length))
})
