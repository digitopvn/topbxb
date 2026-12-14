import { z } from 'zod'
import { AppError, assertAdmin, mutate, type Tool } from './shared.js'
import { admin, member, team, validateAssignee, denied } from './work/access.js'
import { ref, tool } from './work/core.js'
import { sendEmail } from './email.js'

const role = z.enum(['admin', 'lead', 'member', 'viewer'])
const name = z.string().trim().min(1).max(120)
function manage(feature: string, description: string, input: z.ZodRawShape, run: Tool['run']): Tool {
  return {
    feature,
    description,
    input: z.strictObject(input),
    write: true,
    scope: 'org:admin',
    async run(e, a, p) {
      assertAdmin(a)
      return run(e, a, p)
    },
  }
}
export const organizationTools: Record<string, Tool> = {
  whoami: tool('', 'Show your current organization, name, role and permissions.', {}, false, async ({ DB }, a) => {
    const profile = await DB.prepare(
      'SELECT u.name,o.name organization FROM users u,organizations o WHERE u.id=? AND o.id=?',
    )
      .bind(a.userId, a.orgId)
      .first()
    return { ...profile, member_ref: a.userId, role: a.role, locale: a.locale, scopes: a.scopes }
  }),
  organizations_create: manage(
    '',
    'Create an independent organization and become its owner. Switch in the hosted workspace.',
    { name },
    async (e, a, p) => {
      if (a.role !== 'owner') denied(a)
      const id = crypto.randomUUID()
      await mutate(
        e,
        a,
        [
          e.DB.prepare('INSERT INTO organizations VALUES(?,?)').bind(id, p.name),
          e.DB.prepare("INSERT INTO memberships(org_id,user_id,role) VALUES(?,?,'owner')").bind(id, a.userId),
        ],
        'organization',
        id,
        'organizations_create',
      )
      return { name: p.name, switch_url: e.PUBLIC_URL + '/organizations?manage=1' }
    },
  ),
  organizations_update: manage('', 'Rename this organization.', { name }, async (e, a, p) => {
    if (a.role !== 'owner') denied(a)
    await mutate(
      e,
      a,
      [e.DB.prepare('UPDATE organizations SET name=? WHERE id=?').bind(p.name, a.orgId)],
      'organization',
      a.orgId,
      'organizations_update',
    )
    return { name: p.name }
  }),
  teams_list: tool(
    'teams',
    'List active teams you belong to, or all teams as admin.',
    {},
    false,
    async ({ DB }, a) => ({
      items: (
        await DB.prepare(
          `SELECT t.id ref,t.name FROM teams t WHERE org_id=? AND archived=0 AND (? OR EXISTS
   (SELECT 1 FROM team_members x WHERE x.team_id=t.id AND x.org_id=t.org_id AND x.user_id=?)) ORDER BY name`,
        )
          .bind(a.orgId, +admin(a), a.userId)
          .all()
      ).results,
    }),
  ),
  teams_create: manage('teams', 'Create a team.', { name }, async (e, a, p) => {
    const id = crypto.randomUUID()
    await mutate(
      e,
      a,
      [e.DB.prepare('INSERT INTO teams(id,org_id,name) VALUES(?,?,?)').bind(id, a.orgId, p.name)],
      'team',
      id,
      'teams_create',
    )
    return { ref: id, name: p.name }
  }),
  teams_update: manage('teams', 'Rename an active team.', { team_ref: ref, name }, async (e, a, p) => {
    const t = await team(e, a, p.team_ref)
    await mutate(
      e,
      a,
      [e.DB.prepare('UPDATE teams SET name=? WHERE org_id=? AND id=?').bind(p.name, a.orgId, t.id)],
      'team',
      t.id,
      'teams_update',
    )
    return { ref: t.id, name: p.name }
  }),
  teams_archive: manage(
    'teams',
    'Archive an empty team after closing its projects.',
    { team_ref: ref },
    async (e, a, p) => {
      const t = await team(e, a, p.team_ref)
      await mutate(
        e,
        a,
        [
          e.DB.prepare(
            'UPDATE teams SET archived=1 WHERE org_id=? AND id=? AND NOT EXISTS(SELECT 1 FROM projects WHERE team_id=teams.id AND archived=0)',
          ).bind(a.orgId, t.id),
        ],
        'team',
        t.id,
        'teams_archive',
      )
      return { ref: t.id, archived: true }
    },
  ),
  teams_set_member: manage(
    'teams',
    'Add or remove an active member from a team.',
    { team_ref: ref, member_ref: ref, enabled: z.boolean().default(true) },
    async (e, a, p) => {
      const t = await team(e, a, p.team_ref),
        u = await member(e, a, p.member_ref)
      await mutate(
        e,
        a,
        [
          e.DB.prepare(
            p.enabled
              ? 'INSERT OR IGNORE INTO team_members VALUES(?,?,?)'
              : 'DELETE FROM team_members WHERE org_id=? AND team_id=? AND user_id=?',
          ).bind(a.orgId, t.id, u.id),
        ],
        'team',
        t.id,
        'teams_set_member',
        -1,
      )
      return { team: t.name, member: u.name, enabled: p.enabled }
    },
  ),
  members_find: tool(
    'members',
    'Find active colleagues by name or filter by team.',
    { q: ref.optional(), team_ref: ref.optional() },
    false,
    async (e, a, p) => {
      const t = p.team_ref ? await team(e, a, p.team_ref) : null
      const rows = await e.DB.prepare(
        `SELECT u.id ref,u.name,m.role FROM memberships m JOIN users u ON m.user_id=u.id WHERE m.org_id=? AND m.active=1 AND instr(lower(u.name),lower(?))>0 AND (? IS NULL OR EXISTS(SELECT 1 FROM team_members tm WHERE tm.org_id=m.org_id AND tm.team_id=? AND tm.user_id=u.id)) ORDER BY name LIMIT 100`,
      )
        .bind(a.orgId, p.q ?? '', t?.id ?? null, t?.id ?? null)
        .all()
      return { items: rows.results }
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
          e.DB.prepare('UPDATE memberships SET role=? WHERE org_id=? AND user_id=? AND active=1 AND role=?').bind(
            p.role,
            a.orgId,
            u.id,
            u.role,
          ),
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
      const projects = await e.DB.prepare('SELECT DISTINCT project_id FROM tasks WHERE ' + open)
        .bind(a.orgId, u.id)
        .all<{ project_id: string }>()
      for (const r of projects.results) await validateAssignee(e, a, r.project_id, v.id)
      const at = new Date().toISOString()
      await mutate(
        e,
        a,
        [
          e.DB.prepare('UPDATE tasks SET assignee_id=?,version=version+1,updated_at=? WHERE ' + open).bind(
            v.id,
            at,
            a.orgId,
            u.id,
          ),
          e.DB.prepare(
            'UPDATE customers SET owner_id=?,version=version+1,updated_at=? WHERE org_id=? AND owner_id=?',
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
      if (
        await db
          .prepare(
            "SELECT 1 FROM tasks WHERE org_id=? AND assignee_id=? AND archived=0 AND status NOT IN ('done','cancelled') UNION SELECT 1 FROM customers WHERE org_id=? AND owner_id=? AND archived=0 LIMIT 1",
          )
          .bind(a.orgId, u.id, a.orgId, u.id)
          .first()
      )
        throw new AppError('HANDOFF_REQUIRED', 'Use members_reassign before revoking access.', 409)
      await mutate(
        e,
        a,
        [
          db
            .prepare('UPDATE memberships SET active=0 WHERE org_id=? AND user_id=? AND role=?')
            .bind(a.orgId, u.id, u.role),
          db
            .prepare('DELETE FROM invites WHERE org_id=? AND email=(SELECT email FROM users WHERE id=?)')
            .bind(a.orgId, u.id),
          db
            .prepare("DELETE FROM acl_entries WHERE org_id=? AND subject_id=? AND subject_type='user'")
            .bind(a.orgId, u.id),
          ...['team_members', 'task_collaborators', 'api_keys', 'schedules', 'notification_targets'].map((table) =>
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
