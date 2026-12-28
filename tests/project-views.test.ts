import assert from 'node:assert/strict'
import test from 'node:test'
import { invoke } from '../src/catalog.js'
import { dayPlan } from '../src/ui/day-plan.js'
import { projectViews } from '../src/ui/project-views.js'
import { timeline } from '../src/ui/timeline.js'
import { setup } from './fixtures.js'

// Exercise the same layout and date selection used in the signed-in workspace.
const { projRows, projLayoutParams, timelineRows } = new Function(
  dayPlan + projectViews + timeline + '\nreturn {projRows,projLayoutParams,timelineRows}',
)()

test('Project views retain exactly the visible work and its permissions, including undated work', async () => {
  const { env, owner, member } = await setup()
  const run = (name: string, input: object) => invoke(env, owner, name, input)
  const team = await run('teams_create', { name: 'Studio' })
  await run('teams_set_member', { team_ref: team.ref, member_ref: member.userId })
  const project = await run('projects_create', { name: 'Gala', team_ref: team.ref })
  const other = await run('projects_create', { name: 'Concert', team_ref: team.ref })
  const create = (title: string, extra: object = {}) =>
    run('tasks_create', { project_ref: project.ref, title, assignee_ref: member.userId, ...extra })
  await create('Other project', { project_ref: other.ref })
  await create('Private', { assignee_ref: owner.userId })
  const shared = await create('Shared', { assignee_ref: owner.userId })
  await run('access_grant', {
    kind: 'task',
    ref: shared.ref,
    subject_type: 'user',
    subject_ref: member.userId,
    effect: 'allow',
    expected_version: 1,
  })
  const closed = await create('Finished')
  await run('tasks_complete', { task_ref: closed.ref, expected_version: 1 })
  await create('Starts', { start_on: '2027-02-01' })
  await create('Review', { due_date: '2027-02-03' })
  await create('In Sydney', {
    start_on: '2027-02-02',
    due_at: '2027-02-01T13:30:00Z',
    timezone: 'Australia/Sydney',
    status: 'in_progress',
  })

  const { items } = await invoke(env, member, 'tasks_find', {})
  for (const mode of ['list', 'board', 'timeline']) {
    const p = new URLSearchParams({ view: mode })
    const { rows, match, mode: actual } = projRows(items, project, true, p)
    assert.equal(actual, mode)
    const visible = rows.filter(match)
    assert.deepEqual(visible.map((row: any) => row.title).sort(), ['Finished', 'In Sydney', 'Review', 'Shared', 'Starts'])
    const { dates, loose } = timelineRows(visible, true)
    assert.deepEqual(
      dates.map(({ r, start, end, range }: any) => [r.title, start, end, range]),
      [
        ['Starts', '2027-02-01', '2027-02-01', false],
        ['In Sydney', '2027-02-02', '2027-02-02', true],
        ['Review', '2027-02-03', '2027-02-03', false],
      ],
    )
    assert.deepEqual(loose.map((row: any) => row.title).sort(), ['Finished', 'Shared'])
    const readOnly = loose.find((row: any) => row.ref === shared.ref)
    assert.deepEqual([readOnly.can_update, readOnly.can_manage], [false, false])
    assert.deepEqual(timelineRows(visible, false).loose.map((row: any) => row.title), ['Shared'])
    p.set('hide', '1')
    const open = projRows(items, project, true, p)
    assert.equal(open.rows.filter(open.match).length, 4)
    p.set('focus', 'doing')
    const doing = projRows(items, project, true, p)
    assert.deepEqual(doing.rows.filter(doing.match).map((row: any) => row.title), ['In Sydney'])
    assert.deepEqual(projRows(items, project, false, p).rows, [])
    assert.deepEqual(projRows(items, { ...project, archived: true }, true, p).rows, [])
  }
})

test('Switching project task layouts keeps the directory table choice distinct from task views', () => {
  const p = new URLSearchParams('view=table&project=Gala&filter=open&tab=overview&from=2027-01-04')
  for (const mode of ['board', 'timeline', 'list']) {
    for (const [key, val] of Object.entries(projLayoutParams(p, mode))) {
      if (val === null) p.delete(key)
      else p.set(key, String(val))
    }
    const restored = new URLSearchParams(p.toString())
    assert.equal(projRows([], {}, true, restored).mode, mode)
    assert.equal(restored.has('tab'), false)
    assert.equal(restored.get('layout'), 'table')
    assert.equal(restored.get('from'), '2027-01-04')
    assert.equal(restored.get('filter'), 'open')
    assert.equal(restored.get('project'), 'Gala')
  }
})
