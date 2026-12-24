import { AppError, type Actor, type Env } from '../shared.js'
import { assigneeCanWork, local, type Row } from './access.js'
import { deadline, guardProject, invalid } from './core.js'

export async function taskState(env: Env, a: Actor, args: Row, current?: Row) {
  if (current && args.expected_version !== current.version)
    throw new AppError(
      'VERSION_CONFLICT',
      local(
        a,
        'This task changed. Read it again before editing.',
        'Việc này đã thay đổi. Hãy xem lại trước khi sửa.',
      ),
      409,
    )
  if (current && args.source) {
    const prior = await env.DB.prepare(
      'SELECT 1 FROM contributions WHERE org_id=? AND task_id=? AND source=?',
    )
      .bind(a.orgId, current.id, args.source)
      .first()
    if (prior)
      throw new AppError(
        'DUPLICATE_SOURCE',
        local(a, 'Already recorded. Refresh this task.', 'Đã ghi nhận. Hãy tải lại việc này.'),
        409,
      )
  }

  let status = args.status ?? current?.status ?? 'todo'
  const percent = args.progress
  if (!args.status) {
    if (['done', 'cancelled'].includes(status) && (args.blocker || percent !== undefined))
      invalid(a, 'Reopen this task before changing progress.', 'Hãy mở lại việc trước khi cập nhật tiến độ.')
    if (args.blocker) status = 'blocked'
    else if (percent === 100) status = 'done'
    else if (status === 'blocked' && args.blocker === null) status = 'in_progress'
    else if (status === 'todo' && percent > 0) status = 'in_progress'
  }
  if (args.blocker && status !== 'blocked')
    invalid(a, 'Use blocked status or remove the blocker.', 'Chọn trạng thái bị kẹt hoặc bỏ lý do vướng mắc.')
  if (percent !== undefined) {
    if ((status === 'done' && percent !== 100) || (status !== 'done' && percent === 100))
      invalid(a, 'Only completed work can be at 100%.', 'Chỉ việc đã hoàn tất mới có tiến độ 100%.')
    if (status === 'todo' && percent > 0)
      invalid(a, 'Choose in progress or set progress to 0%.', 'Chọn đang làm hoặc đặt tiến độ về 0%.')
  }
  // Older blocked tasks may have no reason. Comments and handoffs must still work.
  const blocker =
    status === 'blocked' ? (args.blocker ?? current?.blocker ?? (args.status ? args.note : null)) : null
  if (status === 'blocked' && (args.blocker === null || (args.status && !blocker)))
    invalid(a, 'What is blocking this task?', 'Việc đang vướng ở đâu?')
  const previous = current?.progress === 100 && status !== 'done' ? 0 : (current?.progress ?? 0)
  const progress = status === 'done' ? 100 : status === 'todo' ? 0 : (percent ?? previous)
  return { status, progress, blocker, ...taskDates(a, args, current) }
}

export function contributionNote(args: Row) {
  if (!args.blocker || args.blocker === args.note) return args.note ?? null
  return args.note ? `${args.note}\n${args.blocker}` : args.blocker
}

function taskDates(a: Actor, args: Row, current?: Row) {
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
    invalid(
      a,
      'Choose a start on or before the due date.',
      'Ngày bắt đầu phải trước hoặc trùng ngày đến hạn.',
    )
  return { ...due, start_on: start }
}

export async function guardRecipients(
  env: Env,
  a: Actor,
  projectId: string,
  id: string,
  assignee: Row | undefined,
  collaborators: Row[],
) {
  const guard = guardProject(a, projectId)
  const people = [...(assignee ? [assignee] : []), ...collaborators]
  if (!people.length) return guard
  // Model each proposed participant as the assignee. Check the same predicate again at commit.
  const refused = `FROM (SELECT ? org_id,? project_id,? id,value assignee_id FROM json_each(?)) candidate
    WHERE NOT ${assigneeCanWork('candidate')}`
  const params = [a.orgId, projectId, id, JSON.stringify(people.map((r) => r.id))]
  const { results } = await env.DB.prepare('SELECT assignee_id id ' + refused)
    .bind(...params)
    .all<Row>()
  if (results.length) {
    const runs = ['owner', 'admin'].includes(a.role)
    const ids = new Set(results.map((r) => r.id))
    const field = assignee && ids.has(assignee.id) ? 'assignee_ref' : 'collaborator_refs'
    const refusedPeople = field === 'assignee_ref' ? [assignee!] : collaborators.filter((r) => ids.has(r.id))
    // A viewer stays refused in any team, so their role is the thing to change.
    const viewers = refusedPeople.filter((r) => r.role === 'viewer')
    const names = [...new Map((viewers.length ? viewers : refusedPeople).map((r) => [r.id, r.name])).values()].join(', ')
    const change = viewers.length
      ? local(a, 'change their role', 'đổi vai trò của họ')
      : local(a, 'add them to its team', 'thêm họ vào nhóm của dự án')
    throw new AppError(
      'FORBIDDEN',
      local(
        a,
        `${names} cannot work in this project yet. Choose someone else, or ${runs ? '' : 'ask an administrator to '}${change}.`,
        `${names} chưa làm việc được trong dự án này. Chọn người khác hoặc ${runs ? '' : 'nhờ quản trị viên '}${change}.`,
      ),
      403,
      [{ field }],
    )
  }
  return { sql: `${guard.sql} AND NOT EXISTS (SELECT 1 ${refused})`, params: [...guard.params, ...params] }
}
