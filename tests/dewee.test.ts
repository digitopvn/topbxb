import assert from 'node:assert/strict'
import test from 'node:test'
import { invoke } from '../src/catalog.js'
import { business } from '../src/ui/business.js'
import { deweeCore } from '../src/ui/dewee-core.js'
import { setup } from './fixtures.js'

const dates = business.slice(business.indexOf('const vnZone='), business.indexOf('const cash='))

// Exercise the functions the page serves inline, with the same few names they borrow from it.
const load = (vi: boolean) =>
  new Function(
    'vi',
    `const t=(vn,en)=>vi?vn:en;${dates};const roles={},cash=String,due=r=>r.due_date||''
    const statuses={todo:'To do',in_progress:'In progress',blocked:'Blocked',done:'Done',cancelled:'Cancelled'}
    const labels={tasks:'Tasks',calendar:'Calendar',crm:'Customer care'}
    ${deweeCore}
    return {dwParse,dwDate,dwAsk,dwPlan,dwChange,dwCommit}`,
  )(vi)
const { dwParse, dwDate, dwAsk, dwPlan, dwChange, dwCommit } = load(false)
const today = '2026-12-22' // Tuesday
const parse = (text: string) => dwParse(text, { today })

test('Vietnamese with or without accents and English requests read as the same change', () => {
  const due = { date: '2026-12-23', time: null }
  const cases: [string, object][] = [
    ['Dời hạn báo giá backdrop sang thứ Tư nhé', { type: 'due', task: 'báo giá backdrop', due }],
    ['doi han bao gia backdrop sang thu 4', { type: 'due', task: 'bao gia backdrop', due }],
    ['Move “Backdrop quote” to Wednesday', { type: 'due', task: 'Backdrop quote', due }],
    ['Dời hạn gửi hồ sơ đến khách sang 23/12 17h30', { type: 'due', task: 'gửi hồ sơ đến khách', due: { ...due, time: '17:30' } }],
    ['dời hạn backdrop sang hôm nào đó', { type: 'due', task: 'backdrop', due: null }],
    ['Cập nhật tiến độ Đặt hoa lên 60%', { type: 'progress', task: 'Đặt hoa', percent: 60 }],
    ['Đặt hoa và backdrop lên 60%', { type: 'progress', task: 'Đặt hoa và backdrop', percent: 60 }],
    ['set Venue to 60%', { type: 'progress', task: 'Venue', percent: 60 }],
    ['Đánh dấu đặt hoa đã xong', { type: 'complete', task: 'đặt hoa' }],
    ['mark Venue as done', { type: 'complete', task: 'Venue' }],
    ['Đặt hoa bị kẹt vì chưa có báo giá', { type: 'block', task: 'Đặt hoa', reason: 'chưa có báo giá' }],
    ['Mark Venue blocked', { type: 'block', task: 'Venue', reason: '' }],
    ['Giao việc đặt hoa cho Minh Trần', { type: 'assign', task: 'đặt hoa', person: 'Minh Trần' }],
    ['assign Venue to me', { type: 'assign', task: 'Venue', person: 'me' }],
    ['Bước tiếp theo của khách ACB là gửi hợp đồng', { type: 'next_step', customer: 'ACB', text: 'gửi hợp đồng' }],
    ['Tạo việc Gọi nhà cung cấp trong dự án YEP giao cho Minh hạn ngày mai', { type: 'create', title: 'Gọi nhà cung cấp', project: 'YEP', person: 'Minh', due }],
  ]
  for (const [text, expected] of cases) assert.deepEqual(parse(text), expected, text)
})

test('Questions never read as changes, and unclear dates stay unset', () => {
  const kinds: [string, string][] = [
    ['Việc nào đang kẹt?', 'tasks'], ['Which tasks are overdue?', 'tasks'], ['Tóm tắt ngày của tôi', 'tasks'], ['viec cua Minh', 'tasks'],
    ['Tuần này cần liên hệ lại với khách nào?', 'callbacks'], ['Lịch tuần này', 'calendar'], ['Hóa đơn đến hạn', 'invoices'],
    ['Ai đang nhiều việc nhất?', 'workload'], ['Tiến độ dự án YEP', 'project_progress'], ['việc nào đã xong', 'find'],
    ['Đặt hoa', 'find'], ['đổi cho tôi cái gì đó', 'find'], ['bạn làm được gì', 'help'],
  ] // prettier-ignore
  for (const [text, type] of kinds) assert.equal(parse(text).type, type, text)
  assert.equal(parse('việc bị kẹt của mình').mine, true)
  assert.deepEqual([parse('việc bị kẹt của Minh').mine, parse('việc bị kẹt của Minh').scope], [false, 'Minh'])
  const dates: [string, string | null][] = [
    ['thứ 3', '2026-12-29'], ['thứ 6', '2026-12-25'], ['thứ 2 tuần sau', '2026-12-28'], ['chủ nhật', '2026-12-27'], ['3 ngày nữa', '2026-12-25'],
    ['05/01', '2027-01-05'], ['20/12', '2026-12-20'], ['31/02', null], ['2026-13-01', null], ['tháng sau', null], ['17:30', null],
  ] // prettier-ignore
  for (const [text, date] of dates) assert.equal(dwDate(text, today)?.date ?? null, date, text)
})

async function office() {
  const { env, owner, member } = await setup()
  const run = (op: string, input: object, actor = owner) => invoke(env, actor, op, input)
  const team = await run('teams_create', { name: 'Studio' })
  await run('teams_set_member', { team_ref: team.ref, member_ref: 'member' })
  const project = await run('projects_create', { name: 'Gala', team_ref: team.ref })
  const first = await run('tasks_create', { title: 'Báo giá hoa', project_ref: project.ref, due_at: '2026-12-22T17:30:00+07:00', assignee_ref: 'member' })
  await run('tasks_create', { title: 'Báo giá backdrop', project_ref: project.ref })
  const state = async (actor = owner, write = true) => ({
    me: actor.userId, today, write, manager: actor.role === 'owner', finance: false, on: () => true, dueToday: () => false,
    tasks: (await run('tasks_find', {}, actor)).items, projects: (await run('projects_list', {}, actor)).items,
    members: (await run('members_find', {}, actor)).items, customers: [],
  }) // prettier-ignore
  return { run, state, owner, member, first }
}

test('Several matches ask, and a proposal writes only through its confirmation, once', async () => {
  const { run, state, first } = await office()
  const d = await state()
  const asked = dwAsk('Dời hạn báo giá sang thứ 4', d)
  assert.equal(asked.kind, 'choose')
  assert.equal(asked.options.length, 2)
  assert.equal(dwAsk('Dời hạn thuê loa sang thứ 4', d).kind, 'say')
  const pick = asked.options.find((o: { label: string }) => o.label === 'Báo giá hoa')
  const next = dwPlan(pick.intent, d)
  assert.deepEqual(next.read, ['tasks_get', { task_ref: first.ref }])
  const change = dwChange(next.intent, await run(...(next.read as [string, object])), d)
  assert.equal(change.kind, 'change')
  // Planning and proposing leave the record alone.
  const before = await run('tasks_get', { task_ref: first.ref })
  assert.deepEqual([before.version, change.args.expected_version], [1, 1])

  const calls: string[] = []
  const write = (op: string, args: object) => (calls.push(op), run(op, args))
  await dwCommit(change, 'same-proposal-key', write)
  await dwCommit(change, 'same-proposal-key', write)
  assert.deepEqual(calls, ['tasks_update', 'tasks_update'])
  const after = await run('tasks_get', { task_ref: first.ref })
  assert.equal(after.version, 2)
  // The deadline keeps the time of day the person did not mention.
  assert.equal(new Date(after.due_at).toISOString(), '2026-12-23T10:30:00.000Z')
  // A proposal made from the older version is refused rather than overwriting.
  await assert.rejects(dwCommit(change, 'another-proposal-key', write), { code: 'VERSION_CONFLICT' })
})

test('A deadline in another time zone keeps its own hour and shows both clocks', async () => {
  const { run, state } = await office()
  const [project] = (await run('projects_list', {})).items
  // 09:30 in Sydney is 05:30 in Vietnam.
  const task = await run('tasks_create', {
    title: 'Sydney call', project_ref: project.ref, due_at: '2026-12-22T22:30:00Z', timezone: 'Australia/Sydney',
  })
  const propose = async (text: string) => dwChange(dwAsk(text, await state()).intent, await run('tasks_get', { task_ref: task.ref }), await state())
  const day = await propose('Move Sydney call to 30/12')
  assert.equal(day.args.due_at, '2026-12-29T22:30:00.000Z')
  assert.equal(day.args.timezone, 'Australia/Sydney')
  const timed = await propose('Move Sydney call to 30/12 08:00')
  assert.equal(timed.args.due_at, '2026-12-30T01:00:00.000Z')
  assert.match(timed.rows[0][2], /08:00/)
  assert.match(timed.rows[1][2], /12:00/)
})

test('People without the right to change get an explanation, not a proposal', async () => {
  const { run, state, member } = await office()
  assert.equal(dwAsk('Hoàn tất Báo giá hoa', await state(member, false)).kind, 'say')
  const d = await state(member)
  const next = dwAsk('Dời hạn Báo giá hoa sang thứ 4', d)
  assert.equal(dwChange(next.intent, await run(...(next.read as [string, object]), member), d).kind, 'say')
  const own = dwAsk('Báo giá hoa lên 40%', d)
  assert.equal(dwChange(own.intent, await run(...(own.read as [string, object]), member), d).op, 'tasks_update')
  assert.equal(dwAsk('Tạo việc Thuê loa', d).kind, 'say')
  assert.equal(dwAsk('kể chuyện cười đi', d).kind, 'unknown')
})

test('A simple first request opens a prefilled review, with one task and no implicit template', async () => {
  const {env,member,owner}=await setup()
  await invoke(env, owner, 'members_set_role', {member_ref:member.userId,role:'lead'})
  const lead={...member,role:'lead' as const}
  const first = {name:'Công việc của tôi',team_name:'Nhóm của tôi'}
  const state = {today,first,me:lead.userId,manager:true,write:true,on:()=>true,tasks:[],projects:[],customers:[],members:[]}
  assert.deepEqual(dwAsk('Tạo việc Kiểm tra âm thanh',state),{kind:'project_form',args:{...first,first_task:'Kiểm tra âm thanh'}})
  assert.equal(dwAsk('Tạo việc Kiểm tra âm thanh hạn ngày mai',state).kind,'say')
  assert.deepEqual(dwAsk('Create project Rehearsal',state).args,{name:'Rehearsal',template:''})
  const shared={...state,projects:[{ref:'shared',name:'Gala'}]}
  assert.equal(dwAsk('Create task Sound in project Gala',shared).kind,'say')
  assert.equal(dwAsk('Create task Sound',shared).kind,'project_form')
  const request=dwAsk('Tạo việc Kiểm tra âm thanh trong dự án Tổng duyệt',state)
  assert.equal((await invoke(env,lead,'teams_list',{})).items.length,0)
  const result=await invoke(env,lead,'projects_start',{...request.args,confirm:true})
  assert.equal(result.name,'Tổng duyệt')
  assert.equal(result.tasks_created,1)
  const follow=dwAsk('Create task Test lighting',{...state,first:undefined,projects:[result]})
  assert.equal(follow.op,'tasks_create')
  assert.equal(follow.args.project_ref,result.ref)
})

test('Workload still shows who leads a checklist without counting its work twice', async () => {
  const { run, state, first } = await office()
  const { project_ref } = await run('tasks_get', { task_ref: first.ref })
  const child = await run('tasks_create', { title: 'Duyệt mẫu hoa', project_ref, parent_ref: first.ref })
  const summary = load(true).dwAsk('Ai đang nhiều việc nhất?', await state())
  assert.equal(summary.rows.length, 1)
  assert.equal(summary.rows[0].ref, 'member')
  assert.match(summary.rows[0].right, /1 việc chính/)
  assert.match(summary.text, /chưa giao/i)
  await run('tasks_assign', { task_ref: child.ref, expected_version: 1, assignee_ref: 'member' })
  const updated = dwAsk('Who has the most work?', await state())
  assert.equal(updated.rows.length, 1)
  assert.equal(updated.rows[0].right, '1 open')
  assert.match(updated.rows[0].hint, /1 checklist/)
})
