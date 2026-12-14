import { z } from 'zod'
import { assertAdmin, type Actor, type Env } from '../shared.js'
import { getVisibleEntity, local, member, team, visibility, type Kind, type Row } from './access.js'
import { commit, invalid, page, patch, ref, tool, version } from './core.js'

const kind = z.enum(['customer', 'project', 'task'])
const target = { kind, ref }
const subject = { ...target, ...version, subject_type: z.enum(['user', 'team']), subject_ref: ref }
const endpoints = {
  from_kind: kind,
  from_ref: ref,
  to_kind: kind,
  to_ref: ref,
  relation: z.enum(['related', 'stakeholder', 'deliverable']).default('related'),
  ...version,
}

async function changeAccess(env: Env, a: Actor, args: Row, revoke = false) {
  assertAdmin(a)
  const row = await getVisibleEntity(env, a, args.kind, args.ref, true)
  const who =
    args.subject_type === 'team' ? await team(env, a, args.subject_ref) : await member(env, a, args.subject_ref)
  if (args.effect === 'deny') {
    const self =
      args.subject_type === 'user'
        ? who.id === a.userId
        : await env.DB.prepare('SELECT 1 FROM team_members WHERE org_id=? AND team_id=? AND user_id=?')
            .bind(a.orgId, who.id, a.userId)
            .first()
    if (self) invalid(a, 'Keep access to manage this record.', 'Hãy giữ quyền quản lý mục này.')
  }
  const key = [a.orgId, args.kind, row.id, args.subject_type, who.id]
  const statement = revoke
    ? env.DB.prepare(
        'DELETE FROM acl_entries WHERE org_id=? AND kind=? AND entity_id=? AND subject_type=? AND subject_id=?',
      ).bind(...key)
    : env.DB.prepare(
        `INSERT INTO acl_entries(org_id,kind,entity_id,subject_type,subject_id,effect) VALUES(?,?,?,?,?,?)
      ON CONFLICT(org_id,kind,entity_id,subject_type,subject_id) DO UPDATE SET effect=excluded.effect`,
      ).bind(...key, args.effect)
  await commit(
    env,
    a,
    [patch(env, a, args.kind, row.id, args.expected_version, {}), statement],
    args.kind,
    row.id,
    revoke ? 'access_revoke' : 'access_grant',
  )
  return {
    ref: row.id,
    version: args.expected_version + 1,
    subject: who.name,
    summary: local(a, 'Access rules updated.', 'Đã cập nhật quyền truy cập.'),
  }
}

async function link(env: Env, a: Actor, args: Row, remove = false) {
  const from = await getVisibleEntity(env, a, args.from_kind, args.from_ref, true)
  const to = await getVisibleEntity(env, a, args.to_kind, args.to_ref, true)
  if (args.from_kind === args.to_kind && from.id === to.id)
    invalid(a, 'Choose two different records.', 'Hãy chọn hai mục khác nhau.')
  const key = [a.orgId, args.from_kind, from.id, args.to_kind, to.id, args.relation]
  const statement = remove
    ? env.DB.prepare(
        'DELETE FROM entity_links WHERE org_id=? AND from_kind=? AND from_id=? AND to_kind=? AND to_id=? AND relation=?',
      ).bind(...key)
    : env.DB.prepare(
        'INSERT INTO entity_links(org_id,from_kind,from_id,to_kind,to_id,relation) VALUES(?,?,?,?,?,?)',
      ).bind(...key)
  const v = visibility(a, args.to_kind, 'other', true)
  const guard = {
    sql: `EXISTS (SELECT 1 FROM ${args.to_kind}s other WHERE other.id=? AND other.archived=0 AND ${v.sql})`,
    params: [to.id, ...v.params],
  }
  await commit(
    env,
    a,
    [patch(env, a, args.from_kind, from.id, args.expected_version, {}, guard), statement],
    args.from_kind,
    from.id,
    remove ? 'relations_unlink' : 'relations_link',
  )
  return {
    ref: from.id,
    version: args.expected_version + 1,
    summary: remove ? local(a, 'Link removed.', 'Đã gỡ liên kết.') : local(a, 'Linked.', 'Đã liên kết.'),
  }
}

export const sharingTools = {
  access_inspect: tool(
    'projects',
    'Inspect explicit access rules for a record as an administrator.',
    target,
    false,
    async (env, a, args) => {
      assertAdmin(a)
      const row = await getVisibleEntity(env, a, args.kind, args.ref)
      const { results: items } = await env.DB.prepare(
        `SELECT ae.subject_type,ae.subject_id subject_ref,ae.effect,coalesce(u.name,t.name) name
      FROM acl_entries ae LEFT JOIN users u ON ae.subject_type='user' AND u.id=ae.subject_id
      LEFT JOIN teams t ON ae.subject_type='team' AND t.id=ae.subject_id AND t.org_id=ae.org_id
      WHERE ae.org_id=? AND ae.kind=? AND ae.entity_id=? ORDER BY name`,
      )
        .bind(a.orgId, args.kind, row.id)
        .all()
      return {
        ref: row.id,
        version: row.version,
        items,
        summary: local(a, `${items.length} rules.`, `${items.length} quy tắc.`),
      }
    },
  ),
  access_grant: tool(
    'projects',
    'Share a record or explicitly deny access. Task shares still require project access.',
    { ...subject, effect: z.enum(['allow', 'deny']).default('allow') },
    true,
    changeAccess,
  ),
  access_revoke: tool(
    'projects',
    'Remove an explicit rule. Team and role permissions still apply.',
    subject,
    true,
    (e, a, x) => changeAccess(e, a, x, true),
  ),
  relations_link: tool(
    'projects',
    'Connect two accessible records without changing their permissions.',
    endpoints,
    true,
    link,
  ),
  relations_unlink: tool(
    'projects',
    'Remove an explicit relation without deleting records.',
    endpoints,
    true,
    (e, a, x) => link(e, a, x, true),
  ),
  relations_list: tool(
    'projects',
    'Show explicit incoming and outgoing links with accessible destinations.',
    {
      ...target,
      ...page,
      cursor: z
        .string()
        .regex(/^\d{1,15}$/)
        .optional(),
    },
    false,
    async (env, a, args) => {
      const row = await getVisibleEntity(env, a, args.kind, args.ref)
      const params: string[] = []
      const branches = kind.options.map((k: Kind) => {
        const v = visibility(a, k, 'dest')
        params.push(...v.params)
        const active =
          k === 'task'
            ? ' AND EXISTS (SELECT 1 FROM projects pr WHERE pr.org_id=dest.org_id AND pr.id=dest.project_id AND pr.archived=0)'
            : ''
        return `SELECT edge.*,dest.${k === 'task' ? 'title' : 'name'} name FROM edge
          JOIN ${k}s dest ON edge.kind='${k}' AND edge.ref=dest.id WHERE dest.archived=0 AND ${v.sql}${active}`
      })
      const source = [a.orgId, args.kind, row.id]
      const { results } = await env.DB.prepare(
        `WITH edge AS (
        SELECT rowid AS seq,'out' AS direction,relation,to_kind kind,to_id ref FROM entity_links WHERE org_id=? AND from_kind=? AND from_id=?
        UNION ALL SELECT rowid,'in',relation,from_kind,from_id FROM entity_links WHERE org_id=? AND to_kind=? AND to_id=?)
        SELECT * FROM (${branches.join(' UNION ALL ')}) WHERE seq>? ORDER BY seq LIMIT ?`,
      )
        .bind(...source, ...source, ...params, Number(args.cursor ?? 0), args.limit + 1)
        .all<Row>()
      const items = results.slice(0, args.limit).map(({ seq, ...item }) => item)
      return {
        items,
        next_cursor: results.length > args.limit ? String(results[args.limit - 1].seq) : null,
        summary: local(a, `${items.length} links.`, `${items.length} liên kết.`),
      }
    },
  ),
}
