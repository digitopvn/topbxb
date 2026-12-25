import assert from 'node:assert/strict'
import test from 'node:test'
import { invoke } from '../src/catalog.js'
import type { Actor } from '../src/shared.js'
import { setup } from './fixtures.js'

async function workspace() {
  const { env, owner, member, other } = await setup()
  const run = (op: string, args: object, actor: Actor = owner) => invoke(env, actor, op, args)
  const team = await run('teams_create', { name: 'Production' })
  await env.DB.exec(`INSERT INTO users(id,name,email) VALUES('mai','Mai','mai@example.com');
    INSERT INTO memberships(org_id,user_id,role) VALUES('first','mai','member')`)
  const mai: Actor = { ...member, userId: 'mai', email: 'mai@example.com' }
  for (const member_ref of ['member', 'mai']) await run('teams_set_member', { team_ref: team.ref, member_ref })
  const project = await run('projects_create', { team_ref: team.ref, name: 'Gala' })
  return { env, run, owner, member, mai, other, project }
}

test('A thank-you is recorded once per chat message and summarized by name without ranking', async () => {
  const { run, member, mai } = await workspace()
  const task = await run('tasks_create', { project_ref: 'Gala', title: 'Stage', assignee_ref: 'mai' })
  await run('tasks_complete', { task_ref: task.ref, expected_version: 1 }, mai)
  const thanks = { member_ref: 'Mai', project_ref: 'Gala', note: 'Stayed late to fix the lights', source: 'zalo:1' }
  const saved = await run('recognitions_record', thanks, member)
  assert.equal(saved.member_ref, 'mai')
  await assert.rejects(run('recognitions_record', thanks, member), { code: 'DUPLICATE_SOURCE' })

  const all = await run('recognitions_summary', {})
  assert.deepEqual(all.people, [{ ref: 'mai', name: 'mai', recognitions: 1, completed: 1, updates: 1 }].map((r) => ({ ...r, name: 'Mai' })))
  assert.equal(all.items[0].recorded_by, 'member')
  assert.equal(all.items[0].self, false)

  // A member sees a colleague's recognitions, not the colleague's task history.
  const seen = await run('recognitions_summary', { member_ref: 'mai' }, member)
  assert.deepEqual(seen.people, [{ ref: 'mai', name: 'Mai', recognitions: 1 }])
  const own = await run('recognitions_summary', {}, mai)
  assert.equal(own.people[0].completed, 1)

  const past = await run('recognitions_summary', { from: '2001-01-01', to: '2001-01-31' })
  assert.deepEqual([past.items, past.people], [[], []])
  await assert.rejects(run('recognitions_summary', { from: '2001-01-01', to: '2003-01-01' }), { code: 'INVALID_INPUT' })
})

test('Recognitions follow project and task access, and only the author or a manager withdraws one', async () => {
  const { env, run, member, mai, other } = await workspace()
  await run('tasks_create', { project_ref: 'Gala', title: 'Private quote', assignee_ref: 'mai' })
  const saved = await run('recognitions_record', { member_ref: 'mai', task_ref: 'Private quote', note: 'Closed the quote' })
  // Another member cannot open the task, so the record stays with its owner and managers.
  assert.equal((await run('recognitions_summary', {}, member)).items.length, 0)
  assert.equal((await run('recognitions_summary', {}, mai)).items[0].task_title, 'Private quote')

  await env.DB.exec(`INSERT INTO users(id,name,email) VALUES('out','Out','out@example.com');
    INSERT INTO memberships(org_id,user_id,role) VALUES('first','out','member')`)
  await assert.rejects(run('recognitions_record', { member_ref: 'out', project_ref: 'Gala', note: 'x' }), {
    details: [{ field: 'member_ref' }],
  })
  await assert.rejects(run('recognitions_record', { member_ref: 'mai', note: 'x' }), { code: 'INVALID_INPUT' })
  await assert.rejects(run('recognitions_record', { member_ref: 'other', project_ref: 'Gala', note: 'x' }, other), {
    code: 'NOT_FOUND',
  })
  assert.equal((await run('recognitions_summary', {}, other)).items.length, 0)

  for (const actor of [member, mai, other])
    await assert.rejects(run('recognitions_withdraw', { recognition_ref: saved.ref }, actor), { code: 'NOT_FOUND' })
  await run('recognitions_withdraw', { recognition_ref: saved.ref })
  assert.equal((await run('recognitions_summary', {})).items.length, 0)

  await run('features_set', { feature: 'recognitions', enabled: false })
  await assert.rejects(run('recognitions_summary', {}), { code: 'FEATURE_DISABLED' })
})

test('A refused write is not reported as saved, and a reopened task counts once', async () => {
  const { env, run, owner, mai } = await workspace()
  const thanks = { member_ref: 'mai', project_ref: 'Gala', note: 'Booked the venue', source: 'discord:2' }
  await assert.rejects(run('recognitions_record', thanks, { ...owner, sessionId: 'gone' }), { code: 'VERSION_CONFLICT' })
  await assert.rejects(run('recognitions_record', { ...thanks, member_ref: 'Nobdy' }), { code: 'NOT_FOUND' })

  const task = await run('tasks_create', { project_ref: 'Gala', title: 'Venue', assignee_ref: 'mai' })
  await run('tasks_complete', { task_ref: task.ref, expected_version: 1 }, mai)
  await env.DB.exec(`UPDATE contributions SET created_at='2001-01-15T05:00:00.000Z' WHERE version=2`)
  await run('tasks_reopen', { task_ref: task.ref, expected_version: 2 }, mai)
  await run('tasks_complete', { task_ref: task.ref, expected_version: 3 }, mai)
  const past = await run('recognitions_summary', { from: '2001-01-01', to: '2001-01-31' })
  assert.ok(past.people.every((r: { completed?: number }) => !r.completed))
  assert.equal((await run('recognitions_summary', {})).people.find((r: { ref: string }) => r.ref === 'mai').completed, 1)
})
