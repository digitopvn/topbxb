import { AppError, type Actor, type Env } from '../shared.js'
import { local, visibility } from './access.js'
import { commit } from './core.js'

// Keep the first-project condition even after a team is archived or membership is removed.
const eligible = `EXISTS (
  SELECT 1 FROM memberships m
  WHERE m.org_id=? AND m.user_id=? AND m.active=1 AND m.role='lead'
    AND NOT EXISTS (SELECT 1 FROM feature_overrides f
      WHERE f.org_id=m.org_id AND f.feature IN ('teams','projects') AND f.enabled=0)
    AND NOT EXISTS (SELECT 1 FROM team_members tm JOIN teams t ON t.org_id=tm.org_id AND t.id=tm.team_id
      WHERE tm.org_id=m.org_id AND tm.user_id=m.user_id AND t.archived=0)
    AND NOT EXISTS (SELECT 1 FROM audit_events e WHERE e.org_id=m.org_id AND e.user_id=m.user_id
      AND e.action IN ('projects_create','projects_start'))
)`

async function availability({ DB }: Pick<Env, 'DB'>, a: Actor, name?: string) {
  if (a.role !== 'lead' || !a.scopes.includes('work:write')) return null
  return DB.prepare(`SELECT EXISTS (SELECT 1 FROM teams WHERE org_id=? AND name=?) taken WHERE ${eligible}`)
    .bind(a.orgId, name ?? null, a.orgId, a.userId)
    .first<{ taken: number }>()
}

export async function canStartFirstProject(env: Pick<Env, 'DB'>, a: Actor): Promise<boolean> {
  return !!(await availability(env, a))
}

type FirstProject = {
  id: string
  name: string
  teamId: string
  teamName: string
  customerId?: string
  firstTask?: string
  project: D1PreparedStatement
  starterTasks: D1PreparedStatement[]
}

export async function startFirstProject(env: Env, a: Actor, p: FirstProject) {
  const status = await availability(env, a, p.teamName)
  if (!status)
    throw new AppError(
      'FORBIDDEN',
      local(
        a,
        'Choose a team you belong to. If none is available, ask an owner or admin to add you.',
        'Chọn một nhóm bạn đang tham gia. Nếu chưa có nhóm, hãy nhờ chủ công ty hoặc quản trị viên thêm bạn.',
      ),
      403,
    )

  if (status.taken)
    throw new AppError(
      'VERSION_CONFLICT',
      local(
        a,
        'That team name is unavailable. Change the team name and confirm again.',
        'Tên nhóm này đã được dùng. Bạn chỉ cần đổi tên nhóm rồi xác nhận lại.',
      ),
      409,
      [{ field: 'team_name' }],
    )

  // mutate checks the first insert before anything else. A concurrent start, new membership,
  // lost customer access or paused feature rolls back the command and all related records.
  const { DB } = env
  const checks = [eligible]
  const params = [a.orgId, a.userId]
  if (p.firstTask || p.starterTasks.length) {
    checks.push("NOT EXISTS (SELECT 1 FROM feature_overrides WHERE org_id=? AND feature='tasks' AND enabled=0)")
    params.push(a.orgId)
  }
  if (p.customerId) {
    const v = visibility(a, 'customer', 'c')
    checks.push(`EXISTS (SELECT 1 FROM customers c WHERE c.id=? AND c.archived=0 AND ${v.sql})`)
    params.push(p.customerId, ...v.params)
  }
  const batch = [
    DB.prepare(`INSERT INTO teams(id,org_id,name) SELECT ?,?,? WHERE ${checks.join(' AND ')}`)
      .bind(p.teamId, a.orgId, p.teamName, ...params),
    DB.prepare('INSERT INTO team_members(org_id,team_id,user_id) VALUES(?,?,?)').bind(a.orgId, p.teamId, a.userId),
    p.project,
    // A conditional project insert must not leave an empty team behind.
    DB.prepare('INSERT INTO write_guard(ok) SELECT 0 WHERE changes()<>1'),
    ...p.starterTasks,
  ]
  const taskId = p.firstTask ? crypto.randomUUID() : undefined
  if (taskId) {
    batch.push(
      DB.prepare('INSERT INTO tasks(id,org_id,project_id,title,assignee_id) VALUES(?,?,?,?,?)')
        .bind(taskId, a.orgId, p.id, p.firstTask, a.userId),
      DB.prepare(`INSERT INTO contributions(id,org_id,task_id,user_id,action,version,status,progress)
        VALUES(?,?,?,?,'create',1,'todo',0)`).bind(crypto.randomUUID(), a.orgId, taskId, a.userId),
    )
  }
  await commit(env, a, batch, 'project', p.id, 'projects_start')
  return {
    ref: p.id,
    name: p.name,
    team_ref: p.teamId,
    team_name: p.teamName,
    version: 1,
    tasks_created: taskId ? 1 : p.starterTasks.length,
    ...(taskId ? { first_task_ref: taskId } : {}),
    summary: local(
      a,
      `Created project “${p.name}” and team “${p.teamName}” with only you.` + (taskId ? ` Assigned “${p.firstTask}” to you.` : ''),
      `Đã tạo dự án “${p.name}” và nhóm “${p.teamName}” chỉ có bạn.` + (taskId ? ` Đã giao việc “${p.firstTask}” cho bạn.` : ''),
    ),
  }
}
