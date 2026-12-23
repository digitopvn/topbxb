import { test } from 'node:test'
import assert from 'node:assert/strict'
import { runInNewContext } from 'node:vm'
import { failure, invoke } from '../src/catalog.js'
import { help } from '../src/ui/help.js'
import { quickFinder } from '../src/ui/search.js'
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
  members: [{ ref: 'me', teams: ['Events'] }],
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
  assert.deepEqual(keys(owner), ['tour', 'team', 'people', 'join', 'project', 'task', 'remind'])
  assert.deepEqual(locked(owner), ['join', 'project', 'task'])
  assert.deepEqual(locked(state({ runs: true, manager: true, teams: [{}] })), ['join', 'task'])
  assert.deepEqual(keys(state({ manager: true })), ['tour', 'project', 'task', 'remind'])
  assert.deepEqual(keys(state()), ['tour', 'update', 'finish', 'remind'])
  assert.deepEqual(locked(state()), ['update', 'finish'])
  assert.deepEqual(keys(state({ writes: false })), ['tour', 'guide'])
  const paused = state({ runs: true, manager: true, on: (key: string) => key !== 'projects' })
  assert.deepEqual(keys(paused), ['tour', 'team', 'people', 'join', 'remind'])
})

test('A step is done only when the work itself is done', () => {
  const done = (s: object) => Array.from(startPlan(s).filter((step) => step.done), (step) => step.key)
  const task = (changes: object) => ({ assignee_ref: 'me', status: 'todo', progress: 0, open: true, ...changes })
  const used = { member_ref: 'me', newcomer: false }
  const member = (...tasks: object[]) => done(state({ me: used, tasks }))
  assert.deepEqual(member(task({})), [])
  assert.deepEqual(member(task({ status: 'in_progress', progress: 40 })), ['update'])
  assert.deepEqual(member(task({ status: 'done', progress: 100 })), ['update', 'finish'])
  assert.deepEqual(member(task({ assignee_ref: 'other', status: 'done', progress: 100 })), [])
  // A colleague finished this task before the new person recorded anything.
  assert.deepEqual(done(state({ tasks: [task({ status: 'done', progress: 100 })] })), [])

  const owner = (changes: object) => done(state({ runs: true, manager: true, ...changes }))
  const me = { ref: 'me', teams: ['Events'] }
  assert.deepEqual(owner({ tasks: [task({ assignee_ref: null })] }), [])
  assert.deepEqual(owner({ tasks: [task({})] }), ['task'])
  assert.deepEqual(owner({ invites: 1 }), ['people'])
  assert.deepEqual(owner({ members: [me, { ref: 'lan', teams: [] }] }), ['people'])
  assert.deepEqual(owner({ members: [me, { ref: 'lan', teams: ['Events'] }] }), ['people', 'join'])
  // An administrator already sees every project.
  assert.deepEqual(owner({ members: [me, { ref: 'lan', role: 'admin', teams: [] }] }), ['people', 'join'])
  assert.deepEqual(owner({ schedule: { active: true } }), ['remind'])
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
  // Everyday words that also appear in a first request must not hide the workflow that was asked for.
  for (const [query, key] of [
    ['cách mời người mới', 'members'],
    ['cách dùng voucher', 'sales'],
    ['how to create a quote', 'sales'],
  ]) {
    const found = (await invoke(env, owner, 'guide_find', { query })) as any
    assert.equal(found.items[0].key, key, query)
    assert.ok(!found.items.some((item: { key: string }) => item.key === 'start'), query)
  }
  // “Start” next to a real subject is about that subject. Someone talking about themselves gets the first steps.
  for (const [query, key] of [
    ['bat dau du an moi', 'projects'],
    ['hướng dẫn sử dụng báo giá', 'sales'],
    ['getting started with invoices', 'cash'],
    ['ngày bắt đầu hợp đồng', 'sales'],
    ['giao việc cho người mới', 'day'],
    ['my first day at this company', 'start'],
    ['bắt đầu từ đâu', 'start'],
    // “Dùng” alone is not “nội dung”.
    ['bắt đầu dùng app', 'start'],
    ['hướng dẫn sử dụng hệ thống', 'start'],
  ])
    assert.equal(((await invoke(env, owner, 'guide_find', { query })) as any).items[0].key, key, query)
})

test('Guide search reads Vietnamese without accents as Vietnamese', () => {
  const code = help.slice(help.indexOf('const guideEnglish='), help.indexOf('const guideAsked='))
  const fold = (text: string) => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd')
  const find = runInNewContext(`${code};guideFind`, { dayFold: fold, labels: {} }) as (
    text: string,
    topics: object[],
  ) => { key: string }[]
  const topic = (key: string, title: string, words: string, text: string) => ({ key, title, words, lead: '', steps: [{ title: '', text }], tips: [] })
  const topics = [
    topic('work', 'Xem và cập nhật việc hôm nay', 'tạo giao công việc create task due', 'Chọn dự án và người phụ trách.'),
    topic('customers', 'Lưu khách hàng', 'customer trùng duplicate', 'Hồ sơ gom dự án của khách.'),
    topic('sales', 'Theo dõi cơ hội', 'tạo báo giá dự báo lưu', 'Dự kiến chốt, trữ'),
    topic('projects', 'Tạo và theo dõi dự án', 'template mẫu', 'Dự án xong thì lưu trữ.'),
  ]
  for (const query of ['Cách tạo dự án', 'cach tao du an', 'cách lưu trữ dự án'])
    assert.equal(find(query, topics)[0]!.key, 'projects', query)
})

test('Giving a task to someone outside the team says whose access is missing', async () => {
  const { env, owner, member } = await setup()
  const { name } = (await env.DB.prepare('SELECT name FROM users WHERE id=?').bind(member.userId).first()) as any
  const { ref: team_ref } = (await invoke(env, owner, 'teams_create', { name: 'Events' })) as any
  const { ref: project_ref } = (await invoke(env, owner, 'projects_create', { name: 'Gala', team_ref })) as any
  const task = { title: 'Backdrop', project_ref, assignee_ref: member.userId }
  await assert.rejects(invoke(env, owner, 'tasks_create', task), {
    code: 'FORBIDDEN',
    message: new RegExp(`^${name} .*thêm họ vào nhóm của dự án`),
    details: [{ field: 'assignee_ref' }],
  })
  // A valid assignee is never blamed for a collaborator.
  const refused = await invoke(env, owner, 'tasks_create', {
    ...task,
    assignee_ref: 'me',
    collaborator_refs: [member.userId],
  }).catch((error) => failure(error))
  assert.deepEqual((refused as any).details, [{ field: 'collaborator_refs' }])
  assert.match((refused as any).next_step, /teams_set_member/)
  await assert.rejects(invoke(env, owner, 'tasks_create', { ...task, assignee_ref: 'nobody' }), {
    code: 'NOT_FOUND',
    details: [{ field: 'assignee_ref' }],
  })
  // Joining the team does not help a viewer, so the advice is another role.
  await invoke(env, owner, 'members_set_role', { member_ref: member.userId, role: 'viewer' })
  await assert.rejects(invoke(env, owner, 'tasks_create', task), { code: 'FORBIDDEN', message: /đổi vai trò/ })
  await invoke(env, owner, 'members_set_role', { member_ref: member.userId, role: 'member' })
  await invoke(env, owner, 'teams_set_member', { team_ref, member_ref: member.userId })
  assert.ok(((await invoke(env, owner, 'tasks_create', task)) as any).ref)
})

test('Quick find puts help after what the person named, and first for a question', () => {
  const from = quickFinder.indexOf('function finderSections('),
    code = quickFinder.slice(from, quickFinder.indexOf('function renderQuickFinder('))
  const sections = runInNewContext(`${code};finderSections`) as (...args: unknown[]) => Map<string, object[]>
  const scored = ['guide', 'action', 'tasks'].map((group) => ({ group }))
  const more = [{ group: 'action', label: 'Ask Dewee' }]
  assert.deepEqual(Array.from(sections(scored, true, false, more).keys()), ['tasks', 'action', 'guide'])
  assert.deepEqual(Array.from(sections(scored, true, true, more).keys()), ['guide', 'tasks', 'action'])
})
