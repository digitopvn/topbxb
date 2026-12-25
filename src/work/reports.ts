import { z } from 'zod'
import { AppError, type Actor, type Env } from '../shared.js'
import { orderDeadlines } from './deadline-order.js'
import {
  admin,
  assigneeCanWork,
  denied,
  getVisibleEntity,
  local,
  member,
  team,
  visibility,
} from './access.js'
import { normalize, page, paginate, ref, search, tool } from './core.js'
import { openDependencies, standup } from './standup.js'

export const taskStatus = z.enum(['todo', 'in_progress', 'blocked', 'done', 'cancelled'])
export type Task = {
  ref: string
  title: string
  project_ref: string
  project_name: string
  parent_ref: string | null
  assignee_ref: string | null
  assignee_name: string | null
  can_work: number
  dependency_ids?: string
  status: string
  progress: number
  blocker: string | null
  start_on: string | null
  due_at: string | null
  due_date: string | null
  timezone: string
  version: number
  editable: number
  manageable: number
  archived: number
}
type Range = {
  actions?: boolean
  project?: string
  team?: string
  customer?: string
  archived?: boolean
  standup?: boolean
  handoff?: boolean
}
type Rollup = { done: number; total: number }
const isOpen = (row: Task) => row.status !== 'done' && row.status !== 'cancelled'

// Compute leaf counts after applying visibility. A hidden child must not change
// either the displayed count or the parent's contribution to the progress bar.
export async function taskRows(env: Env, a: Actor, range: Range = {}) {
  const v = visibility(a, 'task', 't')
  const actions = range.actions && !range.archived && a.role !== 'viewer' && a.scopes.includes('work:write')
  const edit = actions ? visibility(a, 'task', 't', true) : { sql: '0', params: [] }
  const manage = actions ? visibility(a, 'project', 'p', true) : { sql: '0', params: [] }
  const filters = []
  const args: unknown[] = [...edit.params, ...manage.params, ...v.params, +(range.archived ?? false)]
  for (const [column, value] of [
    ['p.id', range.project],
    ['p.team_id', range.team],
    ['p.customer_id', range.customer],
  ]) {
    if (value) {
      filters.push(' AND ' + column + '=?')
      args.push(value)
    }
  }
  // Fetch prerequisites in the same read as both endpoints. Never return the raw IDs.
  const graph =
    range.standup || range.handoff
      ? `(SELECT json_group_array(d.depends_on_id) FROM task_dependencies d
        WHERE d.org_id=t.org_id AND d.task_id=t.id AND d.project_id=t.project_id) dependency_ids,`
      : ''
  const { results } = await env.DB.prepare(
    `SELECT t.id ref,t.title,t.project_id project_ref,p.name project_name,
    t.parent_id parent_ref,t.assignee_id assignee_ref,u.name assignee_name,t.status,t.progress,t.blocker,
    t.start_on,t.due_at,t.due_date,t.timezone,t.version,t.archived,
    ${graph} CASE WHEN t.assignee_id IS NOT NULL AND t.status NOT IN ('done','cancelled')
      THEN ${assigneeCanWork('t', range.archived)} ELSE 0 END can_work,
    ${edit.sql} editable,${manage.sql} manageable FROM tasks t
    JOIN projects p ON p.org_id=t.org_id AND p.id=t.project_id
    LEFT JOIN memberships am ON am.org_id=t.org_id AND am.user_id=t.assignee_id LEFT JOIN users u ON u.id=am.user_id
    WHERE ${v.sql} AND t.archived=? ${range.archived ? '' : 'AND p.archived=0'} ${filters.join('')}
    ORDER BY t.id`,
  )
    .bind(...args)
    .all<Task>()
  const children = new Map<string, Task[]>()
  const ids = new Set(results.map((r) => r.ref))
  for (const row of results) {
    if (!row.parent_ref || !ids.has(row.parent_ref)) {
      row.parent_ref = null
      continue
    }
    const siblings = children.get(row.parent_ref) ?? []
    siblings.push(row)
    children.set(row.parent_ref, siblings)
  }
  const cache = new Map<string, Rollup>()
  function rollup(row: Task): Rollup {
    const cached = cache.get(row.ref)
    if (cached) return cached
    let total = 0,
      done = 0
    const subs = children.get(row.ref)
    if (!subs) {
      total = +(row.status !== 'cancelled')
      done = +(row.status === 'done')
    } else
      for (const child of subs) {
        const count = rollup(child)
        total += count.total
        done += count.done
      }
    cache.set(row.ref, { total, done })
    return { total, done }
  }
  const now = new Date()
  const today = new Map<string, string>()
  const links = range.standup ? openDependencies(results.filter(isOpen)) : undefined
  return orderDeadlines(results).map((row) => {
    const { can_work, dependency_ids, editable, manageable, ...fields } = row
    const open = isOpen(row)
    if (row.due_date && !today.has(row.timezone))
      today.set(row.timezone, now.toLocaleDateString('sv-SE', { timeZone: row.timezone }))
    const overdue =
      open &&
      !!(
        (row.due_at && row.due_at < now.toISOString()) ||
        (row.due_date && row.due_date < today.get(row.timezone)!)
      )
    const { done, total } = rollup(row)
    const leaf = !children.has(row.ref)
    return {
      ...fields,
      ...links?.get(row.ref),
      ...(range.handoff
        ? {
            prerequisites: (JSON.parse(dependency_ids ?? '[]') as string[])
              .filter((id) => ids.has(id))
              .sort(),
          }
        : {}),
      ...(range.actions ? { can_update: !!editable, can_manage: !!editable && !!manageable } : {}),
      open,
      overdue,
      leaf,
      needs_reassignment: open && !!row.assignee_ref && !can_work,
      progress: leaf ? row.progress : total ? Math.round((100 * done) / total) : null,
    }
  })
}

export function metrics(a: Actor, rows: Awaited<ReturnType<typeof taskRows>>) {
  const leaves = rows.filter((r) => r.leaf && r.status !== 'cancelled')
  const total = leaves.length,
    done = leaves.filter((r) => r.status === 'done').length
  const overdue = rows.filter((r) => r.overdue).length,
    blocked = rows.filter((r) => r.status === 'blocked').length
  const unassigned = rows.filter((r) => r.open && !r.assignee_ref).length
  const needs_reassignment = rows.filter((r) => r.needs_reassignment).length
  const progress = total ? Math.round((100 * done) / total) : null
  const summary = total
    ? local(
        a,
        `${done}/${total} complete. ${blocked} blocked, ${overdue} overdue. ${unassigned + needs_reassignment} need an owner.`,
        `Hoàn tất ${done}/${total} việc. ${blocked} việc bị kẹt, ${overdue} việc quá hạn. ${unassigned + needs_reassignment} việc cần giao.`,
      )
    : local(a, 'No tasks yet.', 'Chưa có việc.')
  return {
    summary,
    total,
    done,
    progress,
    blocked,
    overdue,
    unassigned,
    needs_reassignment,
    as_of: new Date().toISOString(),
  }
}

type Scope = { project_ref?: string; team_ref?: string; member_ref?: string; view?: 'standup' }

// The rows a report may describe, after feature, visibility and member checks.
export async function scoped(env: Env, a: Actor, args: Scope) {
  const paused = await env.DB.prepare(
    "SELECT 1 FROM feature_overrides WHERE org_id=? AND feature IN ('tasks','projects') AND enabled=0 LIMIT 1",
  )
    .bind(a.orgId)
    .first()
  if (paused) {
    throw new AppError(
      'FEATURE_DISABLED',
      local(
        a,
        'Enable projects and tasks to run work reports.',
        'Hãy bật dự án và công việc để xem báo cáo.',
      ),
      403,
    )
  }
  const project = args.project_ref ? await getVisibleEntity(env, a, 'project', args.project_ref) : undefined
  const group = args.team_ref ? await team(env, a, args.team_ref) : undefined
  const person = args.member_ref ? await member(env, a, args.member_ref) : undefined
  if (person && !admin(a) && a.role !== 'lead' && person.id !== a.userId) denied(a)
  const range = { project: project?.id, team: group?.id, standup: args.view === 'standup' }
  const all = await taskRows(env, a, range)
  const rows = person ? all.filter((row) => row.assignee_ref === person.id) : all
  return { rows, name: project?.name ?? group?.name ?? person?.name }
}

export async function brief(env: Env, a: Actor, args: Scope & { limit: number; cursor?: string }) {
  const { rows, name } = await scoped(env, a, args)
  const report = { ...metrics(a, rows), name }
  if (args.view === 'standup') return { ...report, ...standup(a, rows, report, args) }
  return { ...report, ...paginate(rows, args) }
}
export const reportTools = {
  reports_project: tool(
    'reports',
    'Summarize visible progress, overdue work and blockers in a project.',
    { ...page, project_ref: ref },
    false,
    brief,
  ),
  reports_team: tool('reports', 'Summarize work for one team.', { ...page, team_ref: ref }, false, brief),
  reports_member: tool(
    'reports',
    'Summarize assignments for a person. Use me for yourself.',
    { ...page, member_ref: ref },
    false,
    brief,
  ),
  reports_overview: tool('reports', 'Summarize all work you can access.', page, false, brief),
  reports_render: tool(
    'reports',
    'Render a private work briefing. Use view=standup for prioritized open tasks, owners, dependencies and next steps.',
    {
      ...page,
      view: z.literal('standup').optional(),
      project_ref: ref.optional(),
      team_ref: ref.optional(),
      member_ref: ref.optional(),
    },
    false,
    async (env, a, args) => {
      const report = await brief(env, a, args)
      if ('text' in report) return report
      const lines = report.items.map((r) =>
        [r.title, r.assignee_name, r.due_at ?? r.due_date, r.blocker].filter(Boolean).join(' · '),
      )
      return { ...report, text: [report.summary, ...lines].join('\n') }
    },
  ),
  my_day: tool(
    'tasks',
    'Show my open assignments, earliest deadlines first.',
    page,
    false,
    async (env, a, args) => {
      const rows = (await taskRows(env, a)).filter((r) => r.open && r.assignee_ref === a.userId)
      const summary = local(a, `You have ${rows.length} open tasks.`, `Bạn còn ${rows.length} việc đang mở.`)
      return { ...paginate(rows, args), summary, total: rows.length, as_of: new Date().toISOString() }
    },
  ),
  tasks_find: tool(
    'tasks',
    'Find tasks by title, project, assignee, status or overdue state.',
    {
      ...search,
      project_ref: ref.optional(),
      assignee_ref: ref.optional(),
      status: taskStatus.optional(),
      overdue: z.boolean().optional(),
    },
    false,
    async (env, a, args) => {
      const project = args.project_ref
        ? (await getVisibleEntity(env, a, 'project', args.project_ref, false, args.archived)).id
        : undefined
      const user = args.assignee_ref ? (await member(env, a, args.assignee_ref)).id : undefined
      const rows = (await taskRows(env, a, { project, archived: args.archived, actions: true })).filter(
        (r) =>
          (!args.q || normalize(r.title).includes(normalize(args.q))) &&
          (!args.status || r.status === args.status) &&
          (!user || r.assignee_ref === user) &&
          (args.overdue === undefined || args.overdue === r.overdue),
      )
      return {
        ...paginate(rows, args),
        summary: local(a, `${rows.length} tasks found.`, `Tìm thấy ${rows.length} việc.`),
      }
    },
  ),
}
