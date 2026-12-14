import assert from 'node:assert/strict'
import test from 'node:test'
import { setup } from './fixtures.js'
import { invoke } from '../src/catalog.js'

test('Local recurrence is atomic on conflict and a tenant or member cannot read a private meeting', async () => {
  const { owner, member, other, env } = await setup()
  const req = {
    title: 'Rehearsal',
    starts_at: '2027-03-07T10:00:00-05:00',
    ends_at: '2027-03-07T11:00:00-05:00',
    timezone: 'America/New_York',
    weekly_count: 2,
  }
  const window = { from: '2027-03-07', days: 21 }
  const r = await invoke(env, owner, 'meetings_create', req)
  for (const a of [other, member]) assert.equal((await invoke(env, a, 'calendar_list', window)).total, 0)
  assert.equal((await invoke(env, owner, 'calendar_list', window)).items[1].starts_at, '2027-03-14T14:00:00.000Z')
  await invoke(env, owner, 'meetings_update', { meeting_ref: r.ref, expected_version: 1, status: 'cancelled' })
  await assert.rejects(invoke(env, owner, 'meetings_create', req), { code: 'BUSY' })
  assert.equal((await invoke(env, owner, 'calendar_list', window)).total, 1)
})
test('A handoff is claimed once after approval. No receipt can be attached to a draft.', async () => {
  const { owner, member, other, env } = await setup()
  const team = await invoke(env, owner, 'teams_create', { name: 'Editorial' })
  const project = await invoke(env, owner, 'projects_create', { team_ref: team.ref, name: 'Campaign' })
  const draft = await invoke(env, owner, 'briefs_create', {
    title: 'Draft',
    body: 'Winter sale',
    provider: 'zernio',
    destination: 'Brand',
    project_ref: project.ref,
  })
  const step = (action: string, expected_version: number, confirm = false) =>
    invoke(env, owner, 'briefs_advance', { brief_ref: draft.ref, action, expected_version, confirm })
  for (const a of [member, other]) assert.equal((await invoke(env, a, 'briefs_list', {})).items.length, 0)
  await assert.rejects(step('record', 1))
  await step('submit', 1)
  await assert.rejects(step('approve', 2))
  await step('approve', 2, true)
  const results = await Promise.allSettled([step('claim', 3, true), step('claim', 3, true)])
  assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1)
  await invoke(env, owner, 'briefs_advance', {
    brief_ref: draft.ref,
    action: 'record',
    expected_version: 4,
    receipt: 'message-4',
  })
  assert.equal((await invoke(env, owner, 'briefs_list', {})).items[0].status, 'delivered')
})
