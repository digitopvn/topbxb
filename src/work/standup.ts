import type { Actor } from '../shared.js'
import { local } from './access.js'
import { paginate } from './core.js'
import type { metrics, Task, taskRows } from './reports.js'

type Link = Pick<Task, 'ref' | 'title' | 'assignee_name'> & { needs_reassignment: boolean }
type Dependencies = { waiting_on: Link[]; blocking: Link[] }
type Row = Awaited<ReturnType<typeof taskRows>>[number]

// Start with visible open tasks before narrowing to a person. A teammate's work
// can still be a prerequisite, but a hidden endpoint must not affect even rank.
export function openDependencies(rows: Task[]) {
  const tasks = new Map(rows.map((row) => [row.ref, row]))
  const links = new Map<string, Dependencies>()
  for (const row of rows) links.set(row.ref, { waiting_on: [], blocking: [] })
  const link = (row: Task): Link => ({
    ref: row.ref,
    title: row.title,
    assignee_name: row.assignee_name,
    needs_reassignment: !!row.assignee_ref && !row.can_work,
  })
  for (const row of rows) {
    const ids: string[] = JSON.parse(row.dependency_ids ?? '[]')
    for (const id of ids.sort()) {
      const prerequisite = tasks.get(id)
      if (!prerequisite || prerequisite.project_ref !== row.project_ref) continue
      links.get(row.ref)!.waiting_on.push(link(prerequisite))
      links.get(id)!.blocking.push(link(row))
    }
  }
  return links
}

function priority(row: Row) {
  if (row.status === 'blocked') return 0
  if (row.overdue) return 1
  if (row.needs_reassignment || !row.assignee_ref) return 2
  if (row.blocking?.length) return 3
  if (row.waiting_on?.length) return 4
  return 5
}

function owner(a: Actor, row: Pick<Link, 'assignee_name' | 'needs_reassignment'>) {
  if (!row.assignee_name) return local(a, 'Unassigned', 'Chưa giao')
  if (!row.needs_reassignment) return row.assignee_name
  return row.assignee_name + local(a, ' (needs reassignment)', ' (cần giao lại)')
}

function nextStep(a: Actor, row: Row) {
  if (row.needs_reassignment) return local(a, 'Find a new owner.', 'Chọn người phụ trách mới.')
  if (!row.assignee_ref) return local(a, 'Agree on an owner.', 'Chốt người phụ trách.')
  if (row.status === 'blocked')
    return local(a, 'Agree who will clear the blocker and when.', 'Chốt ai gỡ vướng và khi nào xong.')
  if (row.waiting_on?.length) return local(a, 'Confirm the handoff time.', 'Chốt giờ bàn giao.')
  // An open checklist can display 100% before its owner has signed off.
  if (!row.leaf && row.progress === 100)
    return local(
      a,
      'Review the steps and close the parent task if ready.',
      'Kiểm tra các bước rồi chốt việc chính nếu đã xong.',
    )
  if (row.overdue) return local(a, 'Confirm a new finish date.', 'Chốt lại hạn hoàn thành.')
  if (row.blocking?.length) return local(a, 'Finish this first.', 'Ưu tiên hoàn tất việc này.')
  return local(a, 'Confirm progress.', 'Cập nhật tiến độ.')
}

function related(a: Actor, links: Link[], label: string) {
  if (!links.length) return
  const extra = links.length > 1 ? ' +' + (links.length - 1) : ''
  return `${label} “${links[0].title}” (${owner(a, links[0])})${extra}`
}

export function standup(
  a: Actor,
  rows: Row[],
  counts: ReturnType<typeof metrics>,
  args: { limit: number; cursor?: string },
) {
  // Stable sort keeps the existing local-deadline and ID order within each priority.
  const open = rows.filter((row) => row.open).sort((x, y) => priority(x) - priority(y))
  const waiting = open.filter((r) => r.waiting_on?.length).length
  const blocking = open.filter((r) => r.blocking?.length).length
  const { done, total, blocked, overdue, unassigned, needs_reassignment } = counts
  const missing = unassigned + needs_reassignment
  const parents = open.filter((row) => !row.leaf).length
  const summary = [
    !open.length && local(a, 'No open work.', 'Không còn việc đang mở.'),
    open.length && !parents && local(a, `${open.length} open.`, `Còn ${open.length} việc.`),
    parents &&
      local(
        a,
        `${open.length} open, including ${parents} parent ${parents === 1 ? 'task' : 'tasks'}.`,
        `Còn ${open.length} mục đang mở, gồm ${parents} việc chính.`,
      ),
    total &&
      (parents
        ? local(
            a,
            `${done}/${total} complete, excluding parent tasks.`,
            `Đã xong ${done}/${total} việc, không tính việc chính.`,
          )
        : local(a, `${done}/${total} complete.`, `Đã xong ${done}/${total} việc.`)),
    (blocked || overdue || missing) &&
      local(
        a,
        `${blocked} blocked, ${overdue} overdue, ${missing} without an owner.`,
        `${blocked} việc bị kẹt, ${overdue} quá hạn, ${missing} cần giao.`,
      ),
    (waiting || blocking) &&
      local(
        a,
        `${waiting} waiting, ${blocking} holding up other tasks.`,
        `${waiting} đang chờ, ${blocking} đang làm chậm việc khác.`,
      ),
  ]
    .filter(Boolean)
    .join(' ')
  const day = new Intl.DateTimeFormat(a.locale === 'vi' ? 'vi-VN' : 'en-GB', {
    timeZone: 'UTC',
    day: 'numeric',
    month: a.locale === 'vi' ? 'numeric' : 'short',
    year: 'numeric',
  })
  const page = paginate(open, args)
  const items = page.items.map((row) => ({
    ...row,
    owner_label: owner(a, row),
    next_step: nextStep(a, row),
  }))
  const lines = items.map((r) =>
    [
      r.project_name,
      r.title,
      r.owner_label,
      r.progress !== null && (r.status === 'in_progress' || r.status === 'blocked') && r.progress + '%',
      r.status === 'blocked' && local(a, 'Blocked', 'Bị kẹt'),
      r.blocker && (r.blocker.length > 120 ? r.blocker.slice(0, 120) + '…' : r.blocker),
      r.overdue && local(a, 'Overdue', 'Quá hạn'),
      r.due_at
        ? new Date(r.due_at).toLocaleString(a.locale === 'vi' ? 'vi-VN' : 'en-GB', {
            timeZone: r.timezone,
            hourCycle: 'h23',
            hour: '2-digit',
            minute: '2-digit',
            day: 'numeric',
            month: 'short',
            year: 'numeric',
            timeZoneName: 'short',
          })
        : r.due_date && Number.isFinite(Date.parse(r.due_date))
          ? day.format(new Date(r.due_date))
          : r.due_date,
      related(a, r.waiting_on ?? [], local(a, 'Waiting on', 'Đang chờ')),
      related(a, r.blocking ?? [], local(a, 'Holding up', 'Đang làm chậm')),
      r.next_step,
    ]
      .filter(Boolean)
      .join(' · ')
      .replace(/\s+/g, ' '),
  )
  return {
    view: 'standup',
    open_total: open.length,
    waiting,
    blocking,
    items,
    next_cursor: page.next_cursor,
    summary,
    text: [summary, ...lines].join('\n'),
  }
}
