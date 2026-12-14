import { AppError, type Actor, type Env } from '../shared.js'

export type Kind = 'task' | 'project' | 'customer'
export type Row = Record<string, any>
export type Filter = { sql: string; params: string[] }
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
export function visibility(a: Actor, kind: Kind, alias: string, write = false): Filter {
  return {
    sql: `(${alias}.org_id=? AND EXISTS (SELECT 1 FROM memberships me WHERE me.org_id=${alias}.org_id
    AND me.user_id=? AND me.active=1 AND me.role=? AND ${policy(kind, alias, write)}))`,
    params: [a.orgId, a.userId, a.role],
  }
}

function unique(a: Actor, ref: string, rows: Row[]): Row {
  const exact = rows.find((r) => r.id === ref)
  if (exact) return exact
  if (!rows.length) return missing(a)
  if (rows.length > 1)
    throw new AppError('AMBIGUOUS_MATCH', local(a, 'Choose a match by name.', 'Hãy chọn một kết quả theo tên.'), 409, {
      choices: rows.map((r) => ({ ref: r.id, name: r.name ?? r.title })),
    })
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
  const v = visibility(a, kind, 'w', write)
  const active = includeArchived
    ? ''
    : `AND w.archived=0 ${
        kind === 'task'
          ? 'AND EXISTS (SELECT 1 FROM projects px WHERE px.org_id=w.org_id AND px.id=w.project_id AND px.archived=0)'
          : ''
      }`
  const { results } = await env.DB.prepare(
    `SELECT w.* FROM ${kind}s w WHERE ${v.sql} ${active}
    AND (w.id=? OR w.${kind === 'task' ? 'title' : 'name'}=? COLLATE NOCASE) ORDER BY w.id=? DESC,w.id LIMIT 20`,
  )
    .bind(...v.params, ref, ref, ref)
    .all<Row>()
  return unique(a, ref, results)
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
  const { results } = await env.DB.prepare(
    `SELECT u.id,u.name,m.role FROM memberships m JOIN users u ON u.id=m.user_id
    WHERE m.org_id=? AND m.active=1 AND (u.id=? OR u.email=? COLLATE NOCASE OR u.name=? COLLATE NOCASE)
    ORDER BY u.id=? DESC LIMIT 20`,
  )
    .bind(a.orgId, key, key, key, key)
    .all<Row>()
  return unique(a, key, results)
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
