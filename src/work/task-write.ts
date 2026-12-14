import { z } from 'zod'
import { AppError, type Actor, type Env } from '../shared.js'
import { assigneeDetails, getVisibleEntity, local, missing, validateAssignee, type Row } from './access.js'
import {
  commit,
  create,
  deadline,
  dueFields,
  guardProject,
  invalid,
  note,
  patch,
  ref,
  tool,
  version,
} from './core.js'
import { taskStatus } from './reports.js'

const edit = { task_ref: ref, ...version }
const evidence = { note: note.optional(), source: ref.optional() }
const people = { assignee_ref: ref.nullish(), collaborator_refs: z.array(ref).max(30).optional() }
const placement = { parent_ref: ref.nullish(), depends_on: z.array(ref).max(30).optional() }
const management = {
  start_on: z.iso.date().nullish(),
  ...dueFields,
  ...people,
  ...placement,
  title: ref.optional(),
  description: note.nullish(),
}
const progress = {
  status: taskStatus.optional(),
  progress: z.number().int().min(0).max(100).optional(),
  blocker: note.nullish(),
}

async function state(env: Env, a: Actor, args: Row, current?: Row) {
  let status = args.status ?? current?.status ?? 'todo'
  let percent = args.progress ?? current?.progress ?? 0
  if (args.progress !== undefined && !args.status) {
    if (percent === 100) status = 'done'
    else if (status === 'todo' && percent > 0) status = 'in_progress'
  }
  if (status === 'done') percent = 100
  if (status === 'todo') percent = 0
  if (status !== 'done' && percent === 100) percent = 0
  const blocker = status === 'blocked' ? (args.blocker ?? current?.blocker ?? args.note) : null
  if (status === 'blocked' && !blocker) invalid(a, 'What is blocking this task?', 'Việc đang vướng ở đâu?')
  if (current && args.source) {
    const prior = await env.DB.prepare('SELECT 1 FROM contributions WHERE org_id=? AND task_id=? AND source=?')
      .bind(a.orgId, current.id, args.source)
      .first()
    if (prior)
      throw new AppError(
        'DUPLICATE_SOURCE',
        local(a, 'Already recorded. Refresh this task.', 'Đã ghi nhận. Hãy tải lại việc này.'),
        409,
      )
  }
  return { status, progress: percent, blocker }
}

async function save(env: Env, a: Actor, args: Row, action = 'update') {
  const current = args.task_ref
    ? await getVisibleEntity(env, a, 'task', args.task_ref, true, action === 'restore')
    : undefined
  const manage =
    !current ||
    ['archive', 'restore', 'assign'].includes(action) ||
    Object.keys(management).some((field) => args[field] !== undefined) ||
    args.status === 'cancelled'
  const project = await getVisibleEntity(env, a, 'project', current?.project_id ?? args.project_ref, manage)
  if (current && project.id !== current.project_id) missing(a)
  const id = current?.id ?? crypto.randomUUID()
  const taskId = async (key: string) => {
    const other = await getVisibleEntity(env, a, 'task', key)
    if (other.project_id !== project.id)
      invalid(a, 'Choose a task in the same project.', 'Hãy chọn việc cùng dự án.')
    return other.id as string
  }
  const person = (key: string) => validateAssignee(env, a, project.id, key)
  const target = args.assignee_ref ? await assigneeDetails(env, a, project.id, args.assignee_ref) : undefined
  const assignee = target?.id ?? args.assignee_ref
  const parent = args.parent_ref ? await taskId(args.parent_ref) : args.parent_ref
  const changeDue = args.due_at !== undefined || args.due_date !== undefined
  const due = deadline({
    due_at: changeDue ? args.due_at : current?.due_at,
    due_date: changeDue ? args.due_date : current?.due_date,
    timezone: args.timezone ?? current?.timezone,
  })
  const start = args.start_on === undefined ? (current?.start_on ?? null) : args.start_on
  const end =
    due.due_date ??
    (due.due_at ? new Date(due.due_at).toLocaleDateString('sv-SE', { timeZone: due.timezone }) : null)
  if (start && end && start > end)
    invalid(a, 'Choose a start on or before the due date.', 'Ngày bắt đầu phải trước hoặc trùng ngày đến hạn.')
  const next = await state(env, a, args, current)
  const title = args.title ?? current?.title
  const data = {
    ...next,
    ...due,
    start_on: start,
    title,
    description: args.description,
    assignee_id: assignee,
    parent_id: parent,
    archived: action === 'archive' ? 1 : 0,
  }
  const guard = manage ? guardProject(a, project.id) : undefined
  const batch = [
    current
      ? patch(env, a, 'task', id, args.expected_version, data, guard)
      : create(
          env,
          a,
          'task',
          {
            ...data,
            id,
            project_id: project.id,
            description: args.description ?? null,
            assignee_id: assignee ?? null,
            parent_id: parent ?? null,
          },
          guard,
        ),
  ]
  if (args.depends_on !== undefined) {
    const dependencies = new Set((await Promise.all(args.depends_on.map(taskId))) as string[])
    batch.push(env.DB.prepare('DELETE FROM task_dependencies WHERE org_id=? AND task_id=?').bind(a.orgId, id))
    for (const other of dependencies)
      batch.push(
        env.DB.prepare(
          'INSERT INTO task_dependencies(org_id,project_id,task_id,depends_on_id) VALUES(?,?,?,?)',
        ).bind(a.orgId, project.id, id, other),
      )
  }
  if (args.collaborator_refs !== undefined) {
    const collaborators = new Set((await Promise.all(args.collaborator_refs.map(person))) as string[])
    batch.push(env.DB.prepare('DELETE FROM task_collaborators WHERE org_id=? AND task_id=?').bind(a.orgId, id))
    for (const user of collaborators)
      batch.push(
        env.DB.prepare('INSERT INTO task_collaborators(org_id,task_id,user_id) VALUES(?,?,?)').bind(
          a.orgId,
          id,
          user,
        ),
      )
  }
  const version = current ? args.expected_version + 1 : 1
  batch.push(
    env.DB.prepare(
      `INSERT INTO contributions(id,org_id,task_id,user_id,action,note,source,version,status,progress)
    VALUES(?,?,?,?,?,?,?,?,?,?)`,
    ).bind(
      crypto.randomUUID(),
      a.orgId,
      id,
      a.userId,
      action,
      args.note ?? null,
      args.source ?? null,
      version,
      next.status,
      next.progress,
    ),
  )
  await commit(env, a, batch, 'task', id, 'tasks_' + action)
  return {
    ref: id,
    title,
    version,
    ...next,
    ...due,
    start_on: start,
    archived: !!data.archived,
    project_ref: project.id,
    project_name: project.name,
    assignee_name: target?.name,
    assignee_ref: assignee === undefined ? (current?.assignee_id ?? null) : assignee,
    summary: local(
      a,
      `Saved “${title}” in ${project.name} (${next.progress}%).`,
      `Đã lưu “${title}” trong ${project.name} (${next.progress}%).`,
    ),
  }
}

export const taskWrites = {
  tasks_create: tool(
    'tasks',
    'Create a task. Use start_on and due_date for a timeline, parent_ref for a subtask, assignee_ref=me for yourself or depends_on for prerequisites.',
    { ...management, ...progress, ...evidence, title: ref, project_ref: ref },
    true,
    (e, a, x) => save(e, a, x, 'create'),
  ),
  tasks_update: tool(
    'tasks',
    'Record status, progress or blockers. Managers can replace collaborators, deadlines and dependencies.',
    { ...edit, ...management, ...progress, ...evidence },
    true,
    (e, a, x) => save(e, a, x),
  ),
  tasks_assign: tool(
    'tasks',
    'Assign a task to a project participant. Pass null to unassign.',
    { ...edit, assignee_ref: ref.nullable(), ...evidence },
    true,
    (e, a, x) => save(e, a, x, 'assign'),
  ),
  tasks_comment: tool(
    'tasks',
    'Add a note, with an optional unique source reference.',
    { ...edit, ...evidence, note },
    true,
    (e, a, x) => save(e, a, x, 'comment'),
  ),
  tasks_complete: tool(
    'tasks',
    'Finish this task only. Subtasks stay unchanged.',
    { ...edit, ...evidence },
    true,
    (e, a, x) => save(e, a, { ...x, status: 'done' }, 'complete'),
  ),
  tasks_reopen: tool('tasks', 'Reopen a task and retain history.', { ...edit, ...evidence }, true, (e, a, x) =>
    save(e, a, { ...x, status: 'in_progress', progress: 0 }, 'reopen'),
  ),
  tasks_archive: tool('tasks', 'Archive a task without deleting its history or subtasks.', edit, true, (e, a, x) =>
    save(e, a, x, 'archive'),
  ),
  tasks_restore: tool('tasks', 'Restore a task to its project.', edit, true, (e, a, x) =>
    save(e, a, x, 'restore'),
  ),
}
