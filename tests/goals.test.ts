import test from 'node:test'
import assert from 'node:assert/strict'
import { setup } from './fixtures.js'
import { invoke } from '../src/catalog.js'
test('Monthly results are private, preserve approved numbers while awaiting review and reject stale decisions', async () => {
  const { env, owner, member, other } = await setup()
  const k = { name: 'Dự án', kind: 'objective', unit: 'dự án', target: 3 }
  const parent = await invoke(env, member, 'goals_create', k)
  const r = await invoke(env, member, 'goals_create', {
    ...k,
    name: 'Bàn giao',
    kind: 'key_result',
    objective_ref: parent.ref,
  })
  const g = { goal_ref: r.ref, reason: 'Delivery note', expected_version: 1 }
  await invoke(env, member, 'goals_checkin', { ...g, value: 2 })
  const decision = { ...g, action: 'approve', expected_version: 2 }
  await assert.rejects(invoke(env, member, 'goals_decide', decision), { code: 'FORBIDDEN' })
  await assert.rejects(invoke(env, other, 'goals_decide', decision), { code: 'NOT_FOUND' })
  await invoke(env, owner, 'goals_decide', decision)
  await assert.rejects(invoke(env, owner, 'goals_decide', decision), { code: 'VERSION_CONFLICT' })
  await invoke(env, member, 'goals_checkin', { ...g, expected_version: 3, value: 3 })
  const view = await invoke(env, member, 'goals_list', {})
  assert.equal(view.items[1].value, 2)
  assert.equal(view.items[1].pending, 3)
  assert.equal(view.items[1].percent, 67)
  assert.equal((await invoke(env, member, 'goals_history', { goal_ref: r.ref })).items.length, 3)
  await assert.rejects(invoke(env, member, 'goals_list', { all_members: true }), { code: 'FORBIDDEN' })
  await assert.rejects(invoke(env, { ...owner, scopes: ['work:read'] }, 'goals_history', { goal_ref: r.ref }), {
    code: 'NOT_FOUND',
  })
  await invoke(env, owner, 'features_set', { feature: 'goals', enabled: false })
  await assert.rejects(invoke(env, member, 'goals_list', {}), { code: 'FEATURE_DISABLED' })
})
