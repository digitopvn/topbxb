import { AppError, digest, type Actor, type Env } from '../shared.js'

export type Kind = 'task' | 'project' | 'customer'
export type Row = Record<string, any>
export type Filter = { sql: string; params: string[] }
export const normalize = (value: string) =>
  value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/đ/g, 'd').trim().replace(/\s+/g, ' ')
export const admin = (a: Actor) => a.role === 'owner' || a.role === 'admin'
export const local = (a: Actor, en: string, vi: string) => (a.locale === 'vi' ? vi : en)
export function denied(a: Actor): never {
  throw new AppError(
    'FORBIDDEN',
    local(a, 'Ask your team lead to make this change.', 'Hãy nhờ trưởng nhóm thực hiện thay đổi này.'),
    403,
  )
}
export function missing(a: Actor): never {
  throw new AppError(
    'NOT_FOUND',
    local(a, 'No accessible match. Check the name.', 'Không tìm thấy mục được phép xem. Hãy kiểm tra tên.'),
    404,
  )
}

// Every predicate anchors the principal in a live membership. Only internal table aliases
// enter the SQL. Keep project checks in the task predicate, including for direct shares.
function teamMember(team: string) {
  return `EXISTS (SELECT 1 FROM team_members tm JOIN teams ta ON ta.org_id=tm.org_id AND ta.id=tm.team_id
    WHERE tm.org_id=me.org_id AND tm.team_id=${team} AND tm.user_id=me.user_id AND ta.archived=0)`
}
function acl(kind: Kind, alias: string, effect: 'allow' | 'deny') {
  return `EXISTS (SELECT 1 FROM acl_entries ae WHERE ae.org_id=me.org_id AND ae.kind='${kind}'
    AND ae.entity_id=${alias}.id AND ae.effect='${effect}' AND
    ((ae.subject_type='user' AND ae.subject_id=me.user_id) OR
     (ae.subject_type='team' AND ${teamMember('ae.subject_id')})))`
}
function policy(kind: Kind, alias: string, write: boolean): string {
  const allow = write ? '0' : acl(kind, alias, 'allow')
  const manager = "me.role IN ('owner','admin')"
  let base: string
  if (kind === 'project') {
    const roles = write ? "('lead')" : "('lead','member')"
    base = `${manager} OR ${allow} OR (me.role IN ${roles} AND ${teamMember(`${alias}.team_id`)})`
  } else if (kind === 'customer') {
    const shared = write
      ? '0'
      : `(me.role='lead' AND EXISTS (SELECT 1 FROM projects cp
      WHERE cp.org_id=me.org_id AND cp.customer_id=${alias}.id AND cp.archived=0 AND ${policy('project', 'cp', true)}))`
    base = `${manager} OR ${allow} OR ${shared} OR
      (me.role IN ${write ? "('lead')" : "('lead','member')"} AND ${alias}.owner_id=me.user_id)`
  } else {
    base = `EXISTS (SELECT 1 FROM projects ap WHERE ap.org_id=me.org_id AND ap.id=${alias}.project_id
      AND ${write ? 'ap.archived=0 AND' : ''} ${policy('project', 'ap', false)}
      AND (${manager} OR ${allow} OR (me.role='lead' AND ${teamMember('ap.team_id')})
        OR (me.role IN ('member','lead') AND (${alias}.assignee_id=me.user_id OR EXISTS
          (SELECT 1 FROM task_collaborators tc WHERE tc.org_id=me.org_id AND tc.task_id=${alias}.id AND tc.user_id=me.user_id)))))`
  }
  // A disabled record must also disappear when reached by a join, relation or export.
  const paused = `EXISTS (SELECT 1 FROM feature_overrides f WHERE f.org_id=me.org_id AND f.feature='${kind}s' AND f.enabled=0)`
  return `(NOT ${paused} AND NOT ${acl(kind, alias, 'deny')} AND (${base}))`
}
// Both existing assignments and proposed handoffs use the recipient's own live access.
export function customerOwnerCanRead(alias: string) {
  return `EXISTS (SELECT 1 FROM memberships me WHERE me.org_id=${alias}.org_id
    AND me.user_id=${alias}.owner_id AND me.active=1 AND me.role<>'viewer'
    AND ${policy('customer', alias, false)})`
}
export function assigneeCanWork(taskAlias: string, includeArchived = false) {
  return `EXISTS (SELECT 1 FROM memberships me WHERE me.org_id=${taskAlias}.org_id
    AND me.user_id=${taskAlias}.assignee_id AND me.active=1 AND me.role<>'viewer'
    AND ${policy('task', taskAlias, !includeArchived)})`
}
// Compare a stored participant to the live project policy, independent of the requester.
export function projectParticipant(projectAlias: string, userColumn: string, manage = false) {
  return `EXISTS (SELECT 1 FROM memberships me WHERE me.org_id=${projectAlias}.org_id
    AND me.user_id=${userColumn} AND me.active=1 AND me.role<>'viewer'
    AND ${policy('project', projectAlias, manage)})`
}
export function visibility(a: Actor, kind: Kind, alias: string, write = false): Filter {
  return {
    sql: `(${alias}.org_id=? AND EXISTS (SELECT 1 FROM memberships me WHERE me.org_id=${alias}.org_id
    AND me.user_id=? AND me.active=1 AND me.role=? AND ${policy(kind, alias, write)}))`,
    params: [a.orgId, a.userId, a.role],
  }
}

// A composed view spans several paginated reads. Check one ordered, authorized
// snapshot on either side, without exposing other teams' writes or audit IDs.
export async function visibleWorkRevision({ DB }: Env, a: Actor) {
  const customers = visibility(a, 'customer', 'c')
  const projects = visibility(a, 'project', 'w')
  const tasks = visibility(a, 'task', 'w')
  const keys = await DB.prepare(
    `SELECT group_concat(entry, '|') AS entries FROM (
       SELECT 'p:' || w.id || ':' || w.version || coalesce(':' || c.id || ':' || c.version, '') AS entry
       FROM projects w
       LEFT JOIN customers c ON c.org_id=w.org_id AND c.id=w.customer_id AND ${customers.sql}
       WHERE w.archived=0 AND ${projects.sql}
       UNION ALL
       SELECT 't:' || w.id || ':' || w.version AS entry FROM tasks w
       WHERE w.archived=0 AND ${tasks.sql}
       ORDER BY entry
     )`,
  )
    .bind(...customers.params, ...projects.params, ...tasks.params)
    .first<{ entries: string | null }>()
  return digest(JSON.stringify([a.orgId, a.userId, a.role, keys?.entries]))
}

function unique(a: Actor, ref: string, rows: Row[]): Row {
  const exact = rows.find((r) => r.id === ref)
  if (exact) return exact
  if (!rows.length) return missing(a)
  if (rows.length > 1) {
    const tasks = rows[0].title !== undefined
    if (tasks && !a.scopes.includes('work:read'))
      throw new AppError(
        'AMBIGUOUS_MATCH',
        local(
          a,
          'Reconnect with read access to choose a task.',
          'Hãy kết nối lại với quyền xem để chọn việc.',
        ),
        409,
      )
    const choices = rows.map((r) =>
      tasks
        ? {
            ref: r.id,
            name: r.title,
            project_name: r.project_name,
            assignee_name: r.assignee_name,
            due_date: r.due_date,
            due_at: r.due_at,
            timezone: r.timezone,
            status: r.status,
            version: r.version,
            archived: !!r.archived,
          }
        : { ref: r.id, name: r.name },
    )
    const message = tasks
      ? local(
          a,
          'Choose a task by project, assignee or deadline.',
          'Hãy chọn việc theo dự án, người phụ trách hoặc hạn chót.',
        )
      : local(a, 'Choose a match by name.', 'Hãy chọn một kết quả theo tên.')
    throw new AppError('AMBIGUOUS_MATCH', message, 409, { choices })
  }
  return rows[0]
}
export async function getVisibleEntity(
  env: Env,
  a: Actor,
  kind: Kind,
  ref: string,
  write = false,
  includeArchived = false,
) {
  // Resolve names across every readable task before deciding if the selected one is writable.
  const task = kind === 'task'
  const v = visibility(a, kind, 'w', write && !task)
  const edit = task && write ? visibility(a, kind, 'w', true) : { sql: '1', params: [] }
  const context = task ? `,p.name project_name,u.name assignee_name,${edit.sql} editable` : ''
  const joins = task
    ? 'JOIN projects p ON p.org_id=w.org_id AND p.id=w.project_id LEFT JOIN users u ON u.id=w.assignee_id'
    : ''
  const active = includeArchived ? '' : `AND w.archived=0 ${task ? 'AND p.archived=0' : ''}`
  const { results } = await env.DB.prepare(
    `SELECT w.*${context} FROM ${kind}s w ${joins} WHERE ${v.sql} ${active}
    AND (w.id=? OR w.${kind === 'task' ? 'title' : 'name'}=? COLLATE NOCASE) ORDER BY w.id=? DESC,w.id LIMIT 20`,
  )
    .bind(...edit.params, ...v.params, ref, ref, ref)
    .all<Row>()
  const row = unique(a, ref, results)
  if (task && write && !row.editable) missing(a)
  return row
}
export async function team(env: Env, a: Actor, ref: string, manage = false) {
  if (manage && !admin(a) && a.role !== 'lead') denied(a)
  const { results } = await env.DB.prepare(
    `SELECT t.id,t.name FROM teams t WHERE t.org_id=? AND t.archived=0
    AND (t.id=? OR t.name=? COLLATE NOCASE)
    AND (? OR EXISTS (SELECT 1 FROM team_members tm WHERE tm.org_id=t.org_id AND tm.team_id=t.id AND tm.user_id=?))
    ORDER BY t.id=? DESC LIMIT 20`,
  )
    .bind(a.orgId, ref, ref, +admin(a), a.userId, ref)
    .all<Row>()
  return unique(a, ref, results)
}
export async function member(env: Env, a: Actor, ref: string) {
  const key = ['me', 'tôi'].includes(ref.toLowerCase()) ? a.userId : ref
  const active = `SELECT u.id,u.name,m.role FROM memberships m JOIN users u ON u.id=m.user_id
    WHERE m.org_id=? AND m.active=1`
  const exact = await env.DB.prepare(
    active + ' AND (u.id=? OR u.email=? COLLATE NOCASE) ORDER BY u.id=? DESC',
  )
    .bind(a.orgId, key, key, key)
    .first<Row>()
  if (exact) return exact
  if (key === a.userId || key.includes('@')) missing(a)
  // SQLite NOCASE only folds ASCII. Resolve accented names in the active organization.
  const { results } = await env.DB.prepare(active + ' ORDER BY u.id')
    .bind(a.orgId)
    .all<Row>()
  const folded = normalize(key)
  return unique(a, key, results.filter((u) => normalize(u.name) === folded).slice(0, 20))
}
export async function assigneeDetails(
  env: Env,
  a: Actor,
  projectId: string,
  memberRef: string,
  includeArchived = false,
) {
  const user = await member(env, a, memberRef)
  if (user.role === 'viewer') denied(a)
  const project = await getVisibleEntity(
    env,
    { ...a, userId: user.id, role: user.role },
    'project',
    projectId,
    false,
    includeArchived,
  )
  if (project.id !== projectId) denied(a)
  return user
}
export async function validateAssignee(
  env: Env,
  a: Actor,
  projectId: string,
  memberRef: string,
  includeArchived = false,
): Promise<string> {
  return (await assigneeDetails(env, a, projectId, memberRef, includeArchived)).id
}
