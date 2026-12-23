import { test } from 'node:test'
import assert from 'node:assert/strict'
import { runInNewContext } from 'node:vm'
import { invoke } from '../src/catalog.js'
import { help } from '../src/ui/help.js'
import { setup } from './fixtures.js'

const code = help.slice(help.indexOf('function startPlan('), help.indexOf('function startInput('))
const { startPlan, startMode } = runInNewContext(`${code};({startPlan,startMode})`) as {
  startPlan: (state: object) => { key: string; done: boolean; setup?: boolean; locked?: boolean }[]
  startMode: (plan: object[], state: object) => string
}
const state = (changes: object = {}) => ({
  me: { member_ref: 'me', newcomer: true },
  runs: false,
  manager: false,
  writes: true,
  on: () => true,
  teams: [],
  members: [{ ref: 'me' }],
  projects: [],
  tasks: [],
  schedule: { active: false },
  invites: 0,
  seen: {},
  ...changes,
})
// Copied out of the page context so that arrays compare as arrays.
const keys = (s: object) => Array.from(startPlan(s), (step) => step.key)
const locked = (s: object) => Array.from(startPlan(s).filter((step) => step.locked), (step) => step.key)
const mode = (s: object) => startMode(startPlan(s), s)

test('First steps match what each person can do and wait for what they depend on', () => {
  const owner = state({ runs: true, manager: true })
  assert.deepEqual(keys(owner), ['tour', 'team', 'people', 'project', 'task', 'remind'])
  assert.deepEqual(locked(owner), ['project', 'task'])
  assert.deepEqual(locked(state({ runs: true, manager: true, teams: [{}] })), ['task'])
  assert.deepEqual(keys(state({ manager: true })), ['tour', 'project', 'task', 'remind'])
  assert.deepEqual(keys(state()), ['tour', 'update', 'finish', 'remind'])
  assert.deepEqual(locked(state()), ['update', 'finish'])
  assert.deepEqual(keys(state({ writes: false })), ['tour', 'guide'])
  const paused = state({ runs: true, manager: true, on: (key: string) => key !== 'projects' })
  assert.deepEqual(keys(paused), ['tour', 'team', 'people', 'remind'])
})

test('First steps stay out of the way of someone who already works here', () => {
  const used = { member_ref: 'me', newcomer: false }
  assert.equal(mode(state()), 'steps')
  assert.equal(mode(state({ me: used })), '')
  // Someone who began keeps the list after a first change, until it is finished or dismissed.
  assert.equal(mode(state({ me: used, seen: { begun: 1 } })), 'steps')
  assert.equal(mode(state({ seen: { begun: 1, hidden: 1 } })), '')
  const mine = { assignee_ref: 'me', status: 'done', progress: 100 }
  const finished = { me: used, tasks: [mine], schedule: { active: true } }
  assert.equal(mode(state({ ...finished, seen: { begun: 1 } })), 'ready')
  assert.equal(mode(state(finished)), '')
  // A company without a team or project needs setting up, whoever opens it.
  assert.equal(mode(state({ me: used, runs: true, manager: true })), 'steps')
})

test('A new person is recognized until a first change, and finds steps for their role', async () => {
  const { env, owner, member } = await setup()
  const newcomer = async (actor: typeof owner) => ((await invoke(env, actor, 'whoami', {})) as any).newcomer
  assert.equal(await newcomer(owner), true)
  await invoke(env, owner, 'teams_create', { name: 'Events' })
  assert.equal(await newcomer(owner), false)
  assert.equal(await newcomer(member), true)
  for (const query of ['tôi là người mới', 'hướng dẫn sử dụng', 'getting started', 'onboarding']) {
    const { items } = (await invoke(env, member, 'guide_find', { query })) as any
    assert.equal(items[0].key, 'start', query)
    assert.deepEqual(items[0].suggested_read, { name: 'my_day', arguments: {} })
    assert.ok(!items[0].steps.some((step: { name: string }) => step.name === 'members_invite'))
  }
  const { items } = (await invoke(env, owner, 'guide_find', { query: 'onboarding' })) as any
  assert.ok(items[0].steps.some((step: { name: string }) => step.name === 'members_invite'))
})
