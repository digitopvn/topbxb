import assert from 'node:assert/strict'
import test from 'node:test'
import { invoke } from '../src/catalog.js'
import type { Actor } from '../src/shared.js'
import { setup } from './fixtures.js'

async function workspace() {
  const { env, owner, member, other } = await setup()
  await env.DB.batch([
    env.DB.prepare('INSERT INTO teams(id,org_id,name) VALUES(?,?,?)').bind('team', owner.orgId, 'Sản xuất'),
    env.DB.prepare('INSERT INTO team_members VALUES(?,?,?)').bind(owner.orgId, 'team', member.userId),
  ])
  const call = (actor: Actor, name: string, input: Record<string, unknown> = {}) =>
    invoke(env, actor, name, input) as Promise<any>
  await call(owner, 'projects_create', { name: 'Gala', team_ref: 'Sản xuất' })
  const task = (title: string, extra: Record<string, unknown> = {}) =>
    call(owner, 'tasks_create', { project_ref: 'Gala', title, ...extra })
  const dashboard = (actor: Actor, input: Record<string, unknown> = {}) =>
    call(actor, 'reports_dashboard', input)
  return { env, owner, member, other, call, task, dashboard }
}
const tab = (result: any, id: string) =>
  result.spec.blocks.find((b: any) => b.type === 'tabs').items.find((t: any) => t.id === id).blocks
const memberTable = (result: any) => tab(result, 'overview').find((b: any) => b.title === 'Theo thành viên')

test('A dashboard carries only visible names, statuses and dates', async () => {
  const { owner, member, other, call, task, dashboard } = await workspace()
  const booked = await task('Đặt địa điểm', { assignee_ref: 'member', due_date: '2020-12-14' })
  await task('Lên kịch bản', { assignee_ref: 'me' })
  await call(member, 'tasks_update', {
    task_ref: booked.ref,
    status: 'blocked',
    blocker: 'Chờ khách chuyển cọc 50 triệu',
    expected_version: 1,
  })

  const all = await dashboard(owner, { from: '2020-12-01' })
  const text = JSON.stringify(all)
  for (const secret of [booked.ref, 'chuyển cọc', '@example.com']) assert.ok(!text.includes(secret), secret)
  assert.deepEqual(
    memberTable(all).rows.map((r: string[]) => r[0]),
    ['member', 'owner'],
  )
  for (const { id } of tab(all, 'kanban')[0].columns) assert.match(id, /^[a-z0-9-]+$/)
  assert.equal(tab(all, 'gantt')[0].items[0].status, 'at-risk')
  assert.equal(tab(all, 'timeline')[0].items[0].when, '14/12/2020')
  assert.deepEqual(all.omitted, { cards: 0, undated: 1, outside_gantt: 0, deadlines: 0 })

  assert.deepEqual(
    memberTable(await dashboard(member)).rows.map((r: string[]) => r[0]),
    ['member'],
  )
  await assert.rejects(dashboard(member, { member_ref: 'owner' }), { code: 'FORBIDDEN' })
  assert.ok(!JSON.stringify(await dashboard(other)).includes('Đặt địa điểm'))
})

test('Large workspaces stay within limits, keep upcoming deadlines and say what was left out', async () => {
  const { owner, task, dashboard } = await workspace()
  for (let i = 0; i < 125; i++) await task('Việc ' + i, { due_date: '2020-12-14' })
  await task('Sắp tới', { due_date: '2099-01-05' })
  const result = await dashboard(owner, { from: '2020-12-14' })
  assert.deepEqual(
    tab(result, 'kanban').map((b: any) => b.cards.length),
    [60, 60],
  )
  assert.deepEqual(
    tab(result, 'gantt').map((b: any) => b.items.length),
    [40, 40, 40],
  )
  const deadlines = tab(result, 'timeline')[0].items
  assert.deepEqual([deadlines.length, deadlines[0].title], [60, 'Sắp tới'])
  assert.deepEqual([result.omitted.cards, result.omitted.deadlines], [6, 66])
  assert.match(result.spec.blocks[1].text, /6 việc vượt giới hạn hiển thị.*66 hạn khác/)
})

test('An overdue parent is a deadline, and the tiles agree with the tables', async () => {
  const { owner, task, dashboard } = await workspace()
  const parent = await task('Mốc khai mạc', { due_date: '2020-12-14' })
  await task('Chuẩn bị', { parent_ref: parent.ref })
  const result = await dashboard(owner)
  assert.equal(tab(result, 'timeline')[0].items[0].title, 'Mốc khai mạc')
  assert.equal(result.spec.blocks[2].items[2].value, '0')
  assert.equal(tab(result, 'overview')[0].rows[0][3], '0')
})

test('Pausing dashboards or reports stops data leaving for a renderer', async () => {
  const { owner, call, task, dashboard } = await workspace()
  await task('Đặt địa điểm')
  await call(owner, 'features_set', { feature: 'dashboards', enabled: false })
  await assert.rejects(dashboard(owner), { code: 'FEATURE_DISABLED' })
  assert.ok((await call(owner, 'reports_overview')).summary)
  await call(owner, 'features_set', { feature: 'dashboards', enabled: true })
  await call(owner, 'features_set', { feature: 'reports', enabled: false })
  await assert.rejects(dashboard(owner), { code: 'FEATURE_DISABLED' })
})
