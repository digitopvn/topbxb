import { z } from 'zod'
import { AppError, isEnabled, type Actor, type Env, type Tool } from '../shared.js'
import { getVisibleEntity, local, missing, team, visibility, type Row } from './access.js'
import {
  commit,
  create,
  guardTeam,
  invalid,
  normalize,
  note,
  page,
  paginate,
  patch,
  ref,
  search,
  tool,
  version,
} from './core.js'
import { metrics, taskRows } from './reports.js'
import { startFirstProject } from './first-project.js'

export const templates = {
  event: [
    ['Brief', 'Nhận yêu cầu'],
    ['Approval', 'Duyệt kế hoạch'],
    ['Production', 'Sản xuất'],
    ['Rehearsal', 'Tổng duyệt'],
    ['Acceptance', 'Nghiệm thu'],
  ],
  social: [
    ['Ideas', 'Lên ý tưởng'],
    ['Draft', 'Viết bản nháp'],
    ['Approval', 'Duyệt nội dung'],
    ['Schedule posts', 'Lên lịch đăng'],
    ['Review', 'Tổng kết'],
  ],
}
const fields = { name: ref, team_ref: ref, customer_ref: ref.nullish(), description: note.nullish() }

export async function projects(env: Env, a: Actor, archived = false, customer?: string, id?: string) {
  const pv = visibility(a, 'project', 'p'),
    cv = visibility(a, 'customer', 'c')
  const { results } = await env.DB.prepare(
    `SELECT p.id ref,p.name,p.description,p.version,p.archived,
    t.id team_ref,t.name team_name,c.id customer_ref,c.name customer_name
    FROM projects p JOIN teams t ON p.org_id=t.org_id AND p.team_id=t.id
    LEFT JOIN customers c ON c.org_id=p.org_id AND c.id=p.customer_id AND ${cv.sql}
    WHERE ${pv.sql} AND p.archived=? AND (? IS NULL OR p.customer_id=?) AND (? IS NULL OR p.id=?)
    ORDER BY p.name,p.id`,
  )
    .bind(...cv.params, ...pv.params, +archived, customer ?? null, customer ?? null, id ?? null, id ?? null)
    .all<Row & { ref: string }>()
  return results
}
async function save(env: Env, a: Actor, args: Row, archived?: boolean, newTeam?: string) {
  const current = args.project_ref
    ? await getVisibleEntity(env, a, 'project', args.project_ref, true, archived === false)
    : undefined
  const id = current?.id ?? crypto.randomUUID()
  const group = newTeam
    ? { id: crypto.randomUUID(), name: newTeam }
    : args.team_ref && (await team(env, a, args.team_ref, true))
  const customer = args.customer_ref && (await getVisibleEntity(env, a, 'customer', args.customer_ref))
  if ((args.template || args.first_task) && !(await isEnabled(env, a.orgId, 'tasks')))
    throw new AppError('FEATURE_DISABLED', 'Tasks are disabled / Công việc đã tắt.', 403)
  const data = {
    name: args.name,
    team_id: group?.id,
    customer_id: args.customer_ref === null ? null : customer?.id,
    description: args.description,
    archived: archived === undefined ? undefined : +archived,
  }
  if (!Object.values(data).some((v) => v !== undefined))
    invalid(a, 'Provide a field to update.', 'Hãy chọn trường cần sửa.')
  const teamId = archived === false ? current?.team_id : group?.id
  if (
    archived === false &&
    !(await env.DB.prepare('SELECT 1 FROM teams WHERE org_id=? AND id=? AND archived=0').bind(a.orgId, teamId).first())
  ) {
    throw new AppError(
      'TEAM_ARCHIVED',
      local(a, 'Restore the team before restoring the project.', 'Hãy khôi phục nhóm trước khi khôi phục dự án.'),
      409,
    )
  }
  const guard = teamId && guardTeam(a, teamId)
  const first = current
    ? patch(env, a, 'project', id, args.expected_version, data, guard)
    : create(
        env,
        a,
        'project',
        {
          id,
          name: args.name,
          team_id: group.id,
          customer_id: customer?.id ?? null,
          description: args.description ?? null,
        },
        guard,
      )
  const titles = args.template ? templates[args.template as keyof typeof templates] : []
  const starterTasks = titles.map(([en, vi]) =>
    env.DB.prepare('INSERT INTO tasks(id,org_id,project_id,title) VALUES(?,?,?,?)').bind(
      crypto.randomUUID(), a.orgId, id, local(a, en, vi),
    ),
  )
  if (newTeam)
    return startFirstProject(env, a, {
      id,
      name: args.name,
      teamId: group.id,
      teamName: newTeam,
      customerId: customer?.id,
      firstTask: args.first_task,
      project: first,
      starterTasks,
    })
  const action = !current ? 'create' : archived === undefined ? 'update' : archived ? 'archive' : 'restore'
  await commit(env, a, [first, ...starterTasks], 'project', id, 'projects_' + action)
  const name = args.name ?? current?.name
  return {
    ref: id,
    name,
    version: current ? args.expected_version + 1 : 1,
    archived: !!archived,
    tasks_created: titles.length,
    summary: local(a, `Saved project “${name}”.`, `Đã lưu dự án “${name}”.`),
  }
}
const edit = { project_ref: ref, ...version }
const creation = { ...fields, template: z.enum(['event', 'social']).optional() }
const startInput = z.strictObject(creation)
  .omit({ team_ref: true })
  .extend({
    team_name: z.string().trim().min(1).max(120),
    first_task: ref.optional(),
    confirm: z.literal(true),
  })
  .refine((p) => !p.template || !p.first_task, {
    path: ['first_task'],
    message: 'Choose a first task or a template / Chọn một việc đầu tiên hoặc một mẫu.',
  })
export const projectTools = {
  projects_start: {
    feature: 'projects',
    scope: 'work:write',
    roles: ['lead'],
    write: true,
    description:
      'When whoami.can_start_first_project is true, confirm once for a new project and team with only you. Add an optional first_task for yourself or a template. Retry with the same idempotency_key.',
    input: startInput,
    run: (env, a, args: z.infer<typeof startInput>) => save(env, a, args, undefined, args.team_name),
  } satisfies Tool,
  projects_create: tool(
    'projects',
    'Create a team project, optionally with five event or social tasks.',
    creation,
    true,
    save,
  ),
  projects_update: tool(
    'projects',
    'Rename, move or update a project. Set customer_ref to null to detach.',
    { ...edit, ...fields, name: ref.optional(), team_ref: ref.optional() },
    true,
    save,
  ),
  projects_archive: tool(
    'projects',
    'Archive a project and stop reminders, preserving its tasks.',
    edit,
    true,
    (e, a, x) => save(e, a, x, true),
  ),
  projects_restore: tool('projects', 'Restore an archived project.', edit, true, (e, a, x) => save(e, a, x, false)),
  projects_list: tool(
    'projects',
    'Find projects by name, team or customer.',
    { ...search, team_ref: ref.optional(), customer_ref: ref.optional() },
    false,
    async (env, a, args) => {
      const group = args.team_ref && (await team(env, a, args.team_ref))
      const customer = args.customer_ref && (await getVisibleEntity(env, a, 'customer', args.customer_ref))
      const items = (await projects(env, a, args.archived, customer && customer.id)).filter(
        (r) => (!group || r.team_ref === group.id) && (!args.q || normalize(r.name).includes(normalize(args.q))),
      )
      return { ...paginate(items, args), summary: local(a, `${items.length} projects.`, `${items.length} dự án.`) }
    },
  ),
  projects_get: tool(
    'projects',
    'Get a project and its visible task progress.',
    { ...page, project_ref: ref },
    false,
    async (env, a, args) => {
      const row = await getVisibleEntity(env, a, 'project', args.project_ref, false, true)
      const [project] = await projects(env, a, !!row.archived, undefined, row.id)
      if (!project) missing(a)
      const rows = row.archived ? [] : await taskRows(env, a, { project: row.id })
      return { ...project, ...metrics(a, rows), ...paginate(rows, args) }
    },
  ),
  projects_activity: tool(
    'projects',
    'Read recent task updates in one project, newest first. Only tasks you can see are included.',
    { ...page, project_ref: ref },
    false,
    async (env, a, args) => {
      const row = await getVisibleEntity(env, a, 'project', args.project_ref, false, true)
      const v = visibility(a, 'task', 't')
      if (args.cursor) {
        const known = await env.DB.prepare(
          `SELECT 1 FROM contributions c JOIN tasks t ON t.org_id=c.org_id AND t.id=c.task_id
          WHERE c.org_id=? AND c.id=? AND t.project_id=? AND ${v.sql}`,
        )
          .bind(a.orgId, args.cursor, row.id, ...v.params)
          .first()
        if (!known) throw new AppError('INVALID_CURSOR', 'Refresh the list / Hãy tải lại danh sách.', 400)
      }
      const { results } = await env.DB.prepare(
        `SELECT c.id ref,c.task_id task_ref,t.title,c.action,c.note,c.status,c.progress,c.created_at,u.name
        FROM contributions c JOIN tasks t ON t.org_id=c.org_id AND t.id=c.task_id JOIN users u ON u.id=c.user_id
        WHERE c.org_id=? AND t.project_id=? AND ${v.sql} AND (? IS NULL OR
          (c.created_at,c.id)<(SELECT created_at,id FROM contributions WHERE org_id=c.org_id AND id=?))
        ORDER BY c.created_at DESC,c.id DESC LIMIT ?`,
      )
        .bind(a.orgId, row.id, ...v.params, args.cursor ?? null, args.cursor ?? null, args.limit + 1)
        .all<Row>()
      const items = results.slice(0, args.limit)
      return { items, next_cursor: results.length > args.limit ? items.at(-1)!.ref : null }
    },
  ),
}
