import { local, missing, getVisibleEntity } from './access.js'
import { ref, tool } from './core.js'
import { taskRows } from './reports.js'

export const tasksGet = tool(
  'tasks',
  'Read a task, prerequisites, collaborators and the last 50 contributions.',
  { task_ref: ref },
  false,
  async (env, a, args) => {
    const task = await getVisibleEntity(env, a, 'task', args.task_ref, false, true)
    const all = await taskRows(env, a, { project: task.project_id, archived: !!task.archived, actions: true })
    const row = all.find((r) => r.ref === task.id)
    if (!row) missing(a)
    // One snapshot and one round trip for all detail rows of the visible task.
    const [{ results: edges }, { results: collaborators }, { results: history }] = await env.DB.batch<
      Record<string, unknown>
    >([
      env.DB.prepare(
        `SELECT task_id,depends_on_id FROM task_dependencies
      WHERE org_id=? AND (task_id=? OR depends_on_id=?)`,
      ).bind(a.orgId, row.ref, row.ref),
      env.DB.prepare(
        `SELECT u.id ref,u.name FROM task_collaborators tc
      JOIN users u ON u.id=tc.user_id WHERE tc.org_id=? AND tc.task_id=? ORDER BY u.name`,
      ).bind(a.orgId, row.ref),
      env.DB.prepare(
        `SELECT c.action,c.version,c.note,c.source,c.status,c.progress,c.created_at,u.name
      FROM contributions c JOIN users u ON u.id=c.user_id
      WHERE c.org_id=? AND c.task_id=? ORDER BY c.version DESC LIMIT 50`,
      ).bind(a.orgId, row.ref),
    ])
    const item = (r: typeof row) => ({ ref: r.ref, title: r.title, status: r.status })
    const depends_on = all
      .filter((r) => edges.some((e) => e.depends_on_id === r.ref && e.task_id === row.ref))
      .map(item)
    const dependents = all
      .filter((r) => edges.some((e) => e.task_id === r.ref && e.depends_on_id === row.ref))
      .map(item)
    const subtasks = all.filter((r) => r.parent_ref === row.ref).map(item)
    return {
      ...row,
      description: task.description,
      depends_on,
      dependents,
      subtasks,
      history,
      collaborators,
      summary: [
        row.project_name,
        row.title,
        row.assignee_name,
        row.due_at ?? row.due_date,
        row.progress === null ? local(a, 'No tasks yet.', 'Chưa có việc.') : row.progress + '%',
        row.blocker,
      ]
        .filter(Boolean)
        .join(' · '),
    }
  },
)
