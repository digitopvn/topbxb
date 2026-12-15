import assert from 'node:assert/strict'
import test from 'node:test'
import { available, invoke } from '../src/catalog.js'
import type { Actor } from '../src/shared.js'
import { setup } from './fixtures.js'
import { client } from './hosted.js'

async function campaign(managerCreated = false) {
  const { env, owner, member, other } = await setup()
  await env.DB.exec(`
    INSERT INTO teams(id,org_id,name) VALUES('a','first','Editorial'),('b','second','Editorial');
    INSERT INTO team_members VALUES('first','a','member');
    INSERT INTO projects(id,org_id,name,team_id)
      VALUES('launch','first','Spring launch','a'),('other','second','Spring launch','b');
  `)
  const draft = {
    title: 'Launch post',
    project_ref: 'Spring launch',
    provider: 'zernio',
    body: 'Restricted launch copy',
    destination: 'Private destination',
    scheduled_at: '2020-04-12T08:00:00+07:00',
  }
  const { ref } = await invoke(env, managerCreated ? owner : member, 'briefs_create', {
    ...draft,
    assignee_ref: member.userId,
  })
  const queue = (actor: Actor, args = {}) => invoke(env, actor, 'briefs_queue', args)
  const advance = (actor: Actor, action: string, expected_version: number, extra = {}) =>
    invoke(env, actor, 'briefs_advance', { brief_ref: ref, expected_version, action, ...extra })
  await advance(member, 'submit', 1)
  return { env, owner, member, other, draft, ref, queue, advance }
}

test('The current review takes priority over new drafts and a return reaches the author privately', async () => {
  const { env, owner, member, other, draft, ref, queue, advance } = await campaign()
  await invoke(env, other, 'briefs_create', draft)
  // Pin the time of the earlier submission so the ordinary list has a deterministic newest draft.
  await env.DB.prepare("UPDATE creative_briefs SET updated_at='2020-01-01' WHERE id=?").bind(ref).run()
  const latest = await invoke(env, member, 'briefs_create', {
    ...draft,
    title: 'New idea',
    scheduled_at: undefined,
  })
  assert.equal((await invoke(env, owner, 'briefs_list', { limit: 1 })).items[0].ref, latest.ref)
  const first = await queue({ ...owner, locale: 'en' }, { project_ref: 'Spring launch', limit: 1 })
  assert.equal(first.total, 2)
  const [review] = first.items
  assert.equal(review.ref, ref)
  assert.equal(review.action, 'review')
  assert.equal(review.overdue, true)
  assert.equal(review.assignee_name, 'member')
  assert.equal(review.project_name, 'Spring launch')
  assert.match(review.review_url, /review=.*&version=2$/)
  assert.doesNotMatch(JSON.stringify(first), /Restricted launch copy|Private destination/)
  const next = await queue(owner, { limit: 1, cursor: first.next_cursor })
  assert.equal(next.items[0].ref, latest.ref)
  assert.equal(next.next_cursor, null)
  const [waiting] = (await queue(member)).items
  assert.equal(waiting.action, 'await_review')
  assert.equal(waiting.review_url, undefined)
  assert.equal((await queue({ ...owner, scopes: ['work:read'] })).items[0].review_url, undefined)
  await advance(owner, 'return', 2)
  const [revision] = (await queue(member)).items
  assert.equal(revision.action, 'revise')
  assert.equal(revision.status, 'draft')
  assert.equal(revision.version, 3)
  assert.equal(revision.review_url, undefined)
  const { project_ref, ...copy } = draft
  await invoke(env, member, 'briefs_update', {
    ...copy,
    body: 'Revised copy',
    expected_version: 3,
    brief_ref: ref,
  })
  assert.equal((await queue(member)).items[0].action, 'revise')
  await advance(member, 'submit', 4)
  assert.match((await queue(owner, { project_ref })).items[0].review_url, /&version=5$/)
  await advance(owner, 'cancel', 5)
  assert.equal((await queue(member)).total, 1)
  await assert.rejects(queue(other, { cursor: first.next_cursor }), { code: 'INVALID_CURSOR' })
  await assert.rejects(queue(other, { project_ref: 'launch' }), { code: 'NOT_FOUND' })
})

test('Only the assignee can claim or recover, and existing approval must still be valid', async () => {
  const { env, owner, member, queue, advance, ref } = await campaign()
  const { send, connect, actor } = client(env)
  let otp = ''
  env.EMAIL_TRANSPORT = async (_, __, text) => {
    otp = text.match(/\d{6}/)?.[0] ?? ''
  }
  const email = owner.email
  await send('/login', { email })
  connect(await send('/login', { email, otp }))
  await send('/organizations')
  const reviewer = await actor('/app')
  assert.ok(reviewer?.sessionId)
  const feedback = 'Change the opening sentence'
  await advance(owner, 'return', 2, { feedback })
  await advance(member, 'submit', 3)
  await assert.rejects(advance(reviewer, 'approve', 2, { confirm: true }), { code: 'VERSION_CONFLICT' })
  await advance(reviewer, 'approve', 4, { confirm: true })
  assert.equal((await queue(member)).items[0].action, 'claim')
  assert.notEqual((await queue(owner)).items[0].action, 'claim')
  await env.DB.exec("UPDATE memberships SET role='member' WHERE user_id='owner'")
  assert.equal((await queue(member)).items[0].action, 'blocked')
  await assert.rejects(advance(member, 'claim', 5, { confirm: true }), { code: 'FORBIDDEN' })
  await env.DB.exec("UPDATE memberships SET role='owner' WHERE user_id='owner'")
  const claimed = await advance(member, 'claim', 5, { confirm: true })
  assert.ok(!JSON.stringify(claimed).includes(feedback))
  const [unknown] = (await queue(member)).items
  assert.equal(unknown.action, 'check_handoff')
  assert.equal(unknown.status, 'claimed')
  for (const field of ['body', 'destination', 'receipt', 'handoff', 'deduplication_key', 'review_url'])
    assert.ok(!(field in unknown))
  assert.notEqual((await queue(owner)).items[0].action, 'check_handoff')
  assert.notEqual((await queue({ ...member, scopes: ['work:read'] })).items[0].action, 'check_handoff')
  await env.DB.exec("INSERT INTO acl_entries VALUES('first','project','launch','user','owner','deny')")
  assert.equal((await queue(member)).items[0].action, 'blocked')
  assert.equal((await queue(owner)).total, 0)
  await assert.rejects(invoke(env, member, 'briefs_resume', { brief_ref: ref }), { code: 'FORBIDDEN' })
  await env.DB.exec('DELETE FROM acl_entries')
  await advance(member, 'record', 6, { receipt: 'provider-confirmation' })
  assert.equal((await queue(owner)).total, 0)
  assert.equal((await queue(member)).total, 0)
})

test('A paused feature, lost team access or read-only scope never grants a review', async () => {
  const { env, owner, member, queue } = await campaign()
  await assert.rejects(queue({ ...member, scopes: ['work:write'] }), { code: 'FORBIDDEN' })
  await env.DB.exec("DELETE FROM team_members WHERE user_id='member'")
  assert.equal((await queue(member)).total, 0)
  assert.equal((await queue(owner)).items[0].action, 'blocked')
  await env.DB.exec("UPDATE memberships SET active=0 WHERE user_id='member'")
  assert.equal((await queue(member)).total, 0)
  for (const feature of ['campaigns', 'projects']) {
    await invoke(env, owner, 'features_set', { feature, enabled: false })
    assert.ok(!(await available(env, owner)).some(([name]) => name === 'briefs_queue'))
    await assert.rejects(queue(owner), { code: 'FEATURE_DISABLED' })
    await invoke(env, owner, 'features_set', { feature, enabled: true })
  }
})

test('Review order uses instants across offsets, and a direct project share cannot turn a lead into a reviewer', async () => {
  const { env, owner, member, queue, draft, ref } = await campaign()
  const ids = [ref]
  for (const scheduled_at of ['2020-04-12T01:00:00Z', '2020-04-12T09:00:00+09:00']) {
    const brief = await invoke(env, member, 'briefs_create', { ...draft, scheduled_at })
    ids.push(brief.ref)
    await invoke(env, member, 'briefs_advance', {
      action: 'submit',
      brief_ref: brief.ref,
      expected_version: 1,
    })
  }
  const first = await queue(owner, { limit: 1 })
  assert.equal(first.items[0].ref, ids[2])
  const rest = await queue(owner, { cursor: first.next_cursor })
  assert.deepEqual(
    rest.items.map((row: { ref: string }) => row.ref),
    ids.slice(0, 2).sort(),
  )
  await env.DB.exec(`UPDATE memberships SET role='lead' WHERE user_id='member';
    DELETE FROM team_members WHERE user_id='member';
    INSERT INTO acl_entries VALUES('first','project','launch','user','member','allow');`)
  const shared = await queue({ ...member, role: 'lead' })
  assert.equal(shared.total, 3)
  for (const row of shared.items) {
    assert.equal(row.action, 'await_review')
    assert.equal(row.review_url, undefined)
  }
})

test('Feedback stays with authorized people across edits and expires on resubmission', async () => {
  const { env, owner, member, other, advance, queue, draft, ref } = await campaign(true)
  const feedback = 'Sửa ngày mở bán'
  const read = async (a: Actor, expected?: string) => {
    for (const name of ['briefs_list', 'briefs_queue']) {
      const result = await invoke(env, { ...a, scopes: ['work:read'] }, name, {})
      assert.equal(result.items.length, 1)
      assert.equal(result.items[0].feedback, expected)
      if (!expected) assert.ok(!JSON.stringify(result).includes(feedback))
    }
  }
  await env.DB.exec(`
    INSERT INTO users(id,name,email) VALUES('peer','Peer','peer@example.test');
    INSERT INTO memberships(org_id,user_id,role) VALUES('first','peer','member');
    INSERT INTO team_members VALUES('first','a','peer'),('first','a','owner');
  `)
  const peer = { ...member, userId: 'peer', email: 'peer@example.test' }
  for (const invalid of ['  ', 'x'.repeat(1001)])
    await assert.rejects(advance(owner, 'return', 2, { feedback: invalid }), { code: 'INVALID_INPUT' })
  await assert.rejects(advance(owner, 'cancel', 2, { feedback }), { code: 'INVALID_INPUT' })
  await assert.rejects(advance(peer, 'return', 2, { feedback }), { code: 'FORBIDDEN' })
  await assert.rejects(advance(owner, 'return', 1, { feedback }), { code: 'VERSION_CONFLICT' })
  const returned = await advance(owner, 'return', 2, {
    feedback: '  ' + feedback + '  ',
    idempotency_key: 'revise-launch',
  })
  assert.ok(!JSON.stringify(returned).includes(feedback))
  assert.ok(!JSON.stringify(await invoke(env, owner, 'activity_list', {})).includes(feedback))
  await read(member, feedback)
  await read(peer)
  assert.equal((await queue(other)).total, 0)
  await env.DB.exec(
    "UPDATE memberships SET role='lead' WHERE user_id='peer'; UPDATE memberships SET role='member' WHERE user_id='owner'",
  )
  await read({ ...peer, role: 'lead' }, feedback)
  await read({ ...owner, role: 'member' }, feedback)
  await env.DB.exec("INSERT INTO acl_entries VALUES('first','project','launch','user','member','deny')")
  for (const name of ['briefs_list', 'briefs_queue'])
    assert.equal((await invoke(env, member, name, {})).items.length, 0)
  await env.DB.exec("DELETE FROM acl_entries; UPDATE memberships SET role='member' WHERE user_id='peer'")
  await read(peer)
  const { project_ref, ...copy } = draft
  await invoke(env, member, 'briefs_update', {
    ...copy,
    body: 'Updated release date',
    brief_ref: ref,
    expected_version: 3,
  })
  await read(member, feedback)
  assert.equal((await queue(member, { project_ref })).items[0].action, 'revise')
  await advance(member, 'submit', 4)
  await read(member)
  assert.equal(
    await env.DB.prepare('SELECT feedback FROM creative_briefs WHERE id=?').bind(ref).first('feedback'),
    null,
  )
})

test('Reassignment and cancellation clear the note, including reassignment by an older worker', async () => {
  for (const path of ['reassign', 'cancel', 'legacy']) {
    const { env, member, owner, advance, ref, queue } = await campaign()
    await advance(owner, 'return', 2, { feedback: 'Private note' })
    if (path === 'cancel') await advance(owner, 'cancel', 3)
    else if (path === 'reassign') {
      await invoke(env, owner, 'briefs_reassign', { brief_ref: ref, assignee_ref: 'me', expected_version: 3 })
      assert.equal((await queue(owner)).items[0].action, 'submit')
    } else
      await env.DB.prepare(
        "UPDATE creative_briefs SET assignee_id=?, status='draft',version=version+1 WHERE id=?",
      )
        .bind(owner.userId, ref)
        .run()
    assert.equal(
      await env.DB.prepare('SELECT feedback FROM creative_briefs WHERE id=?').bind(ref).first('feedback'),
      null,
    )
    assert.ok(!JSON.stringify(await queue(member)).includes('Private note'))
  }
})
