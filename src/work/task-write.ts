import { z } from 'zod'
import { AppError, type Actor, type Env } from '../shared.js'
import { getVisibleEntity, local, member, missing, type Row } from './access.js'
import { contributionNote, guardRecipients, taskState } from './task-state.js'
import { commit, create, dueFields, invalid, note, patch, ref, tool, version } from './core.js'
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
  const next = await taskState(env, a, args, current)
  // Someone who left the company is a wrong choice in one field, not a missing task.
  const person = (key: string, field: string) =>
    member(env, a, key).catch((err) => {
      if (!(err instanceof AppError) || err.code !== 'NOT_FOUND') throw err
      throw new AppError(
        'NOT_FOUND',
        local(a, 'No active member matches. Choose someone else.', 'Không tìm thấy người này trong công ty. Hãy chọn người khác.'),
        404,
        [{ field }],
      )
    })
  const target = args.assignee_ref ? await person(args.assignee_ref, 'assignee_ref') : undefined
  const helpers: Row[] = await Promise.all((args.collaborator_refs ?? []).map((key: string) => person(key, 'collaborator_refs')))
  const collaborators = args.collaborator_refs && new Set<string>(helpers.map((r) => r.id))
  const assignee = target?.id ?? args.assignee_ref
  const parent = args.parent_ref ? await taskId(args.parent_ref) : args.parent_ref
  const title = args.title ?? current?.title
  const data = {
    ...next,
    title,
    description: args.description,
    assignee_id: assignee,
    parent_id: parent,
    archived: action === 'archive' ? 1 : 0,
  }
  const guard = manage ? await guardRecipients(env, a, project.id, id, target, helpers) : undefined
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
  if (collaborators) {
    batch.push(
      env.DB.prepare('DELETE FROM task_collaborators WHERE org_id=? AND task_id=?').bind(a.orgId, id),
    )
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
      contributionNote(args),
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
    archived: !!data.archived,
    project_ref: project.id,
    project_name: project.name,
    assignee_name: assignee === undefined ? (current?.assignee_name ?? null) : (target?.name ?? null),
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
    'Report progress, pause with blocker or resume with blocker:null. Reopen finished work before changing progress. Managers can change owners, deadlines and dependencies.',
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
  tasks_reopen: tool(
    'tasks',
    'Resume a paused task at the same progress or restart completed work at 0%.',
    { ...edit, ...evidence },
    true,
    (e, a, x) => save(e, a, { ...x, status: 'in_progress' }, 'reopen'),
  ),
  tasks_archive: tool(
    'tasks',
    'Archive a task without deleting its history or subtasks.',
    edit,
    true,
    (e, a, x) => save(e, a, x, 'archive'),
  ),
  tasks_restore: tool('tasks', 'Restore a task to its project.', edit, true, (e, a, x) =>
    save(e, a, x, 'restore'),
  ),
}
