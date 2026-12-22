import assert from 'node:assert/strict'
import test from 'node:test'
import { invoke } from '../src/catalog.js'
import { taskEditor } from '../src/ui/task-editor.js'
import { setup } from './fixtures.js'

// Exercise the same draft functions served inline by both workspace runtimes.
const { taskChanges, taskReview } = new Function(taskEditor + '\nreturn {taskChanges,taskReview}')()

test('Reviewing repeated task conflicts keeps edits and explicit clears without reverting untouched fields', async () => {
  const { env, owner } = await setup()
  const run = (op: string, input: object) => invoke(env, owner, op, input)
  const team = await run('teams_create', { name: 'Studio' })
  const project = await run('projects_create', { name: 'Gala', team_ref: team.ref })
  const task = await run('tasks_create', {
    title: 'Venue',
    project_ref: project.ref,
    status: 'in_progress',
    progress: 10,
    start_on: '2027-01-01',
    due_date: '2027-01-10',
  })
  const get = () => run('tasks_get', { task_ref: task.ref })
  const update = (expected_version: number, edits: object) =>
    run('tasks_update', { task_ref: task.ref, expected_version, ...edits })
  const open = await get()
  const fields = ['assignee_ref', 'start_on', 'due_date']
  const draft = taskChanges(
    open,
    {
      status: open.status,
      progress: '0',
      due_date: open.due_date,
      note: 'Check agreement',
    },
    fields,
  )
  assert.deepEqual(draft, { progress: 0, note: 'Check agreement', start_on: null })
  await update(open.version, { progress: 65, due_date: '2027-01-12', assignee_ref: 'me' })
  await assert.rejects(update(open.version, draft), { code: 'VERSION_CONFLICT' })
  const current = await get()
  const review = taskReview(open, draft, current)
  assert.equal(review.allowed, true)
  assert.deepEqual(review.draft, draft)
  assert.equal((await get()).version, current.version)
  await update(current.version, { status: 'done' })
  await assert.rejects(update(current.version, review.draft), { code: 'VERSION_CONFLICT' })
  const completed = await get()
  const second = taskReview(current, review.draft, completed)
  assert.deepEqual(second.draft, { ...draft, status: 'in_progress' })
  const reopened = taskChanges(
    completed,
    {
      status: 'in_progress',
      progress: '0',
      note: draft.note,
      due_date: completed.due_date,
      assignee_ref: completed.assignee_ref,
    },
    fields,
  )
  assert.deepEqual(reopened, { status: 'in_progress', note: draft.note, start_on: null })
  await update(completed.version, reopened)
  const final = await get()
  assert.deepEqual(
    [final.status, final.progress, final.start_on, final.due_date, final.assignee_ref, final.history[0].note],
    ['in_progress', 0, null, '2027-01-12', owner.userId, draft.note],
  )
  assert.equal(taskReview(final, draft, final), null)
  await run('tasks_archive', { task_ref: task.ref, expected_version: final.version })
  assert.equal(taskReview(final, draft, await get()), null)
})

test('Reviewing a date-only deadline clears a time set meanwhile and leaves collaborators alone', () => {
  const opened = { ref: 't', version: 1, status: 'todo', due_date: '2027-01-10', collaborators: [] }
  const latest = {
    ...opened,
    version: 2,
    leaf: true,
    can_update: true,
    can_manage: true,
    due_date: null,
    due_at: '2027-01-12T09:00:00.000Z',
    collaborators: [{ ref: 'b' }],
  }
  assert.deepEqual(taskReview(opened, { due_date: '2027-01-11' }, latest), {
    draft: { due_date: '2027-01-11', due_at: null },
    allowed: true,
  })
})

test('Undoing a completed task restores its progress and refuses to overwrite a later change', async () => {
  const { env, owner } = await setup()
  const run = (op: string, input: object) => invoke(env, owner, op, input)
  const team = await run('teams_create', { name: 'Studio' })
  const project = await run('projects_create', { name: 'Gala', team_ref: team.ref })
  const task = await run('tasks_create', { title: 'Stage', project_ref: project.ref, status: 'in_progress', progress: 60 })
  const set = (expected_version: number, edits: object) =>
    run('tasks_update', { task_ref: task.ref, expected_version, ...edits })
  const done = await set(task.version, { status: 'done' })
  const undo = { status: 'in_progress', progress: 60 }
  const restored = await set(done.version, undo)
  assert.deepEqual([restored.status, restored.progress], ['in_progress', 60])
  await assert.rejects(set(done.version, undo), { code: 'VERSION_CONFLICT' })
})
