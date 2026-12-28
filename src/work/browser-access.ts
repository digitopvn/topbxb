import { invoke } from '../catalog.js'
import type { Actor, Env, Tool } from '../shared.js'
import { admin, visibility } from './access.js'

// The browser catalog stamp covers the role and operations. Team membership and
// individual project shares can change without a new stamp or a page reload.
export async function browserWorkAccess(
  env: Env,
  actor: Actor,
  catalog: [string, Tool][],
  firstProject: boolean,
) {
  const has = (name: string) => catalog.some(([key]) => key === name)
  const manage = admin(actor) || actor.role === 'lead'
  const visible = visibility(actor, 'project', 'p')
  const writable = visibility(actor, 'project', 'p', true)
  const [teams, projects] = await Promise.all([
    has('teams_list')
      ? invoke(env, actor, 'teams_list', {}).then((data) => data.items.length as number)
      : null,
    has('projects_list')
      ? env.DB.prepare(
          `SELECT count(*) AS total, count(CASE WHEN ${writable.sql} THEN 1 END) AS managed
           FROM projects p WHERE p.archived=0 AND ${visible.sql}`,
        )
          .bind(...writable.params, ...visible.params)
          .first<{ total: number; managed: number }>()
      : null,
  ])
  const start = manage && has('projects_create')
  const first = firstProject && has('projects_start') && teams === 0
  const includeTask = first && has('tasks_create')
  let next: string | undefined
  if (first && !includeTask)
    next =
      'Tasks are paused. Offer projects_start for an empty first project and a new team containing only you.'
  else if (first)
    next =
      'Offer projects_start now. Use first_task for the requested task assigned to the requester, without a template. A single review creates the new self-only team, project and optional task.'
  else if (start && teams === 0)
    next =
      actor.role === 'lead'
        ? 'An owner or administrator must add you to an active team. You cannot join an existing team yourself.'
        : 'Create a team first, then use its name for the project.'
  else if (start && teams && projects?.managed === 0)
    next = 'Create a project in your team with projects_create first. Use the saved project for tasks_create.'
  return {
    as_of: 'live',
    role: actor.role,
    can_create_team: has('teams_create'),
    can_start_first_project: first,
    can_include_first_task: includeTask,
    can_create_project: !start ? false : teams === null ? null : teams > 0,
    can_create_task: manage && has('tasks_create') && !!projects?.managed,
    visible_teams: teams,
    visible_projects: projects?.total ?? null,
    next_step: next,
  }
}
