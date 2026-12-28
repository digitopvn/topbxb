import { z } from 'zod'
import { AppError, mutate, type Tool } from './shared.js'
import { admin, member, team, denied } from './work/access.js'
import { ref, tool } from './work/core.js'
import { canStartFirstProject } from './work/first-project.js'
import { people } from './people.js'
import { manage } from './manage.js'

const name = z.string().trim().min(1).max(120)
export const organizationTools: Record<string, Tool> = {
  whoami: tool('', 'Show your current organization, name, role and permissions. newcomer marks no recorded changes. Offer projects_start only when can_start_first_project is true.', {}, false, async ({ DB }, a) => {
    const row = await DB.prepare(
      'SELECT u.name,o.name organization,EXISTS(SELECT 1 FROM audit_events e WHERE e.org_id=o.id AND e.user_id=u.id) worked FROM users u,organizations o WHERE u.id=? AND o.id=?',
    )
      .bind(a.userId, a.orgId)
      .first<{ name: string; organization: string; worked: number }>()
    return {
      name: row?.name,
      organization: row?.organization,
      member_ref: a.userId,
      role: a.role,
      locale: a.locale,
      scopes: a.scopes,
      // Nobody has recorded a change under this name here yet, so an assistant can offer a short introduction.
      newcomer: !row?.worked,
      can_start_first_project: await canStartFirstProject({ DB }, a),
    }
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
  teams_restore: manage(
    'teams',
    'Restore an archived team by name or reference.',
    { team_ref: ref },
    async (e, a, p) => {
      const row = await e.DB.prepare(
        'SELECT id,name FROM teams WHERE org_id=? AND archived=1 AND (id=? OR name=? COLLATE NOCASE) ORDER BY id=? DESC LIMIT 1',
      )
        .bind(a.orgId, p.team_ref, p.team_ref, p.team_ref)
        .first<{ id: string; name: string }>()
      if (!row) throw new AppError('NOT_FOUND', 'No matching archived team.', 404)
      await mutate(
        e,
        a,
        [e.DB.prepare('UPDATE teams SET archived=0 WHERE org_id=? AND id=? AND archived=1').bind(a.orgId, row.id)],
        'team',
        row.id,
        'teams_restore',
      )
      return { name: row.name, ref: row.id, archived: false }
    },
  ),
  ...people,
}
