import { z } from 'zod'
import { AppError, assertAdmin, isEnabled, mutate, type Tool } from './shared.js'
import { admin, assigneeCanWork, denied, local, member, normalize, team, visibility } from './work/access.js'
import { ref, tool } from './work/core.js'
import { sendEmail } from './email.js'
import { manage } from './manage.js'
const role = z.enum(['admin', 'lead', 'member', 'viewer'])
export const people: Record<string, Tool> = {
  members_find: tool(
    'members',
    'Find active colleagues by name, including unaccented Vietnamese, or team. Use visible teams to clarify duplicate names. Never infer a member from a display name alone.',
    { q: ref.optional(), team_ref: ref.optional() },
    false,
    async (e, a, p) => {
      const teams = await isEnabled(e, a.orgId, 'teams')
      if (p.team_ref && !teams) denied(a)
      const t = p.team_ref ? await team(e, a, p.team_ref) : null
      const query = normalize(p.q ?? '')
      const rows = await e.DB.prepare(
        `SELECT u.id ref,u.name,m.role,
          (SELECT json_group_array(t.name)
           FROM teams t JOIN team_members tm ON tm.org_id=t.org_id AND tm.team_id=t.id
           WHERE ? AND t.org_id=m.org_id AND t.archived=0 AND tm.user_id=m.user_id
            AND (? OR EXISTS(SELECT 1 FROM team_members x WHERE x.org_id=t.org_id AND x.team_id=t.id AND x.user_id=?))) teams
         FROM memberships m JOIN users u ON m.user_id=u.id WHERE m.org_id=? AND m.active=1
         AND (? IS NULL OR EXISTS(SELECT 1 FROM team_members tm WHERE tm.org_id=m.org_id AND tm.team_id=? AND tm.user_id=u.id))
         ORDER BY name,u.id LIMIT ?`,
      )
        .bind(+teams, +admin(a), a.userId, a.orgId, t?.id ?? null, t?.id ?? null, query ? -1 : 100)
        .all<{ ref: string; name: string; role: string; teams: string }>()
      return {
        items: rows.results
          .filter((r) => normalize(r.name).includes(query))
          .slice(0, 100)
          .map((row) => ({ ...row, teams: (JSON.parse(row.teams) as string[]).sort() })),
      }
    },
  ),
  members_invite: manage(
    'members',
    'Preview an invitation. Send only after the requester confirms the recipient.',
    { email: z.email(), role: role.default('member'), confirm: z.boolean().default(false) },
    async (e, a, p) => {
      if (p.role === 'admin' && a.role !== 'owner') denied(a)
      const email = p.email.toLowerCase()
      if (!p.confirm) return { recipient: email, role: p.role, requires_confirmation: true }
      const expires = new Date(Date.now() + 7 * 86400000).toISOString()
      const org = await e.DB.prepare('SELECT name FROM organizations WHERE id=?').bind(a.orgId).first('name')
      await mutate(
        e,
        a,
        [
          e.DB.prepare(
            `INSERT INTO invites VALUES(?,?,?,?,?) ON CONFLICT(org_id,email) DO UPDATE SET role=excluded.role,expires_at=excluded.expires_at,invited_by=excluded.invited_by`,
          ).bind(a.orgId, email, p.role, expires, a.userId),
        ],
        'invitation',
        crypto.randomUUID(),
        'members_invite',
      )
      await sendEmail(
        e,
        email,
        'TOPBXB · Invitation / Lời mời',
        String(org) +
          '\nĐăng nhập bằng email này để tham gia trong vòng 7 ngày.\nSign in with this address within 7 days.\n' +
          e.PUBLIC_URL +
          '/login',
      )
      return { sent: true, expires_at: expires }
    },
  ),
  members_invites: {
    ...tool(
      'members',
      'List invitations nobody has accepted yet, as an administrator. Read the expiry before resending one.',
      {},
      false,
      async (e, a) => {
        assertAdmin(a)
        const { results: items } = await e.DB.prepare(
          `SELECT i.email,i.role,i.expires_at,i.expires_at<=? expired,u.name invited_by
           FROM invites i LEFT JOIN users u ON u.id=i.invited_by
           WHERE i.org_id=? ORDER BY i.expires_at DESC,i.email LIMIT 201`,
        )
          .bind(new Date().toISOString(), a.orgId)
          .all<{ expired: number }>()
        return {
          items: items.slice(0, 200).map((row) => ({ ...row, expired: !!row.expired })),
          truncated: items.length > 200,
        }
      },
    ),
    scope: 'org:admin',
  },
  members_cancel_invite: manage(
    'members',
    'Withdraw a pending invitation.',
    { email: z.email() },
    async (e, a, p) => {
      await mutate(
        e,
        a,
        [e.DB.prepare('DELETE FROM invites WHERE org_id=? AND email=?').bind(a.orgId, p.email)],
        'invitation',
        crypto.randomUUID(),
        'members_cancel_invite',
      )
      return { cancelled: true }
    },
  ),
  members_set_role: manage(
    'members',
    'Change the role of an active colleague.',
    { member_ref: ref, role },
    async (e, a, p) => {
      const u = await member(e, a, p.member_ref)
      if (u.role === 'owner' || (a.role !== 'owner' && [p.role, u.role].includes('admin'))) denied(a)
      await mutate(
        e,
        a,
        [
          e.DB.prepare(
            'UPDATE memberships SET role=? WHERE org_id=? AND user_id=? AND active=1 AND role=?',
          ).bind(p.role, a.orgId, u.id, u.role),
        ],
        'member',
        u.id,
        'members_set_role',
      )
      return { name: u.name, role: p.role }
    },
  ),
  members_reassign: manage(
    'members',
    'Hand open work and customer ownership to an authorized colleague.',
    { member_ref: ref, to_ref: ref },
    async (e, a, p) => {
      const u = await member(e, a, p.member_ref),
        v = await member(e, a, p.to_ref)
      if (v.role === 'viewer' || u.id === v.id) denied(a)
      const open = "org_id=? AND assignee_id=? AND archived=0 AND status NOT IN ('done','cancelled')"
      // Check the prospective owner against every record, including task-specific denials.
      // Repeat the test in the write batch so a concurrent policy change aborts the entire handoff.
      const currentTask = visibility(a, 'task', 'candidate')
      const currentCustomer = visibility(a, 'customer', 'c', true)
      const customer = visibility({ ...a, userId: v.id, role: v.role }, 'customer', 'c')
      const allowed = `NOT EXISTS(SELECT 1 FROM
        (SELECT org_id,id,project_id,? assignee_id FROM tasks WHERE ${open}) candidate
        WHERE NOT ${currentTask.sql} OR NOT ${assigneeCanWork('candidate', true)}) AND NOT EXISTS(SELECT 1 FROM
        (SELECT org_id,id,? owner_id FROM customers WHERE org_id=? AND owner_id=? AND archived=0) c
        WHERE NOT ${currentCustomer.sql} OR NOT ${customer.sql})`
      const params = [
        v.id,
        a.orgId,
        u.id,
        ...currentTask.params,
        v.id,
        a.orgId,
        u.id,
        ...currentCustomer.params,
        ...customer.params,
      ]
      if (
        !(await e.DB.prepare('SELECT ' + allowed + ' ok')
          .bind(...params)
          .first('ok'))
      )
        throw new AppError(
          'FORBIDDEN',
          local(
            a,
            'Check access for both people to every open task and active customer before handing off.',
            'Hãy kiểm tra quyền của bạn và người nhận trên các công việc và khách hàng cần bàn giao.',
          ),
          403,
        )
      const at = new Date().toISOString()
      await mutate(
        e,
        a,
        [
          e.DB.prepare('INSERT INTO write_guard(ok) SELECT ' + allowed).bind(...params),
          e.DB.prepare('DELETE FROM write_guard'),
          e.DB.prepare('UPDATE tasks SET assignee_id=?,version=version+1,updated_at=? WHERE ' + open).bind(
            v.id,
            at,
            a.orgId,
            u.id,
          ),
          e.DB.prepare(
            'UPDATE customers SET owner_id=?,version=version+1,updated_at=? WHERE org_id=? AND owner_id=? AND archived=0',
          ).bind(v.id, at, a.orgId, u.id),
        ],
        'member',
        u.id,
        'members_reassign',
        -1,
      )
      return { assigned_to: v.name }
    },
  ),
  members_deactivate: manage(
    'members',
    'Revoke access after handing open work to another member.',
    { member_ref: ref },
    async (e, a, p) => {
      const u = await member(e, a, p.member_ref)
      if (u.role === 'owner' || (u.role === 'admin' && a.role !== 'owner')) denied(a)
      const db = e.DB
      const pending = `SELECT 1 FROM tasks WHERE org_id=? AND assignee_id=? AND archived=0 AND status NOT IN ('done','cancelled')
        UNION ALL SELECT 1 FROM customers WHERE org_id=? AND owner_id=? AND archived=0 LIMIT 1`
      const owners = [a.orgId, u.id, a.orgId, u.id]
      if (
        await db
          .prepare(pending)
          .bind(...owners)
          .first()
      )
        throw new AppError('HANDOFF_REQUIRED', 'Use members_reassign before revoking access.', 409)
      await mutate(
        e,
        a,
        [
          db
            .prepare(
              'UPDATE memberships SET active=0 WHERE org_id=? AND user_id=? AND role=? AND NOT EXISTS (' +
                pending +
                ')',
            )
            .bind(a.orgId, u.id, u.role, ...owners),
          db
            .prepare('DELETE FROM invites WHERE org_id=? AND email=(SELECT email FROM users WHERE id=?)')
            .bind(a.orgId, u.id),
          db
            .prepare("DELETE FROM acl_entries WHERE org_id=? AND subject_id=? AND subject_type='user'")
            .bind(a.orgId, u.id),
          ...['team_members', 'task_collaborators', 'api_keys', 'schedules', 'notification_targets'].map(
            (table) =>
              db.prepare('DELETE FROM ' + table + ' WHERE org_id=? AND user_id=?').bind(a.orgId, u.id),
          ),
        ],
        'member',
        u.id,
        'members_deactivate',
      )
      return { name: u.name, active: false }
    },
  ),
}
