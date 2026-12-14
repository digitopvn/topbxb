import { z } from 'zod'
import { AppError, mutate, type Tool } from '../shared.js'
import { getVisibleEntity } from '../work/access.js'
import { admin, unavailable } from './common.js'
import { destination } from './dispatch.js'

const time = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/)
const read = { scope: 'work:read', feature: 'schedules' }
const write = { ...read, scope: 'work:write', write: true }

export const scheduleTools: Record<string, Tool> = {
  schedules_list: {
    ...read,
    description: 'Show your private reminder settings. Set a schedule to start.',
    input: z.strictObject({}),
    async run(env, actor) {
      const schedule = await env.DB.prepare(
        `SELECT paused,timezone,brief_at,weekends,quiet_start,quiet_end
        FROM schedules WHERE org_id=? AND user_id=?`,
      )
        .bind(actor.orgId, actor.userId)
        .first()
      return { schedule, active: schedule?.paused === 0 }
    },
  },
  schedules_set: {
    ...write,
    description: 'Activate or replace your personal brief and deadline reminders. Use local 24-hour times.',
    input: z.strictObject({
      timezone: z.string().max(64).default('Asia/Ho_Chi_Minh'),
      brief_at: time.default('08:30'),
      weekends: z.boolean().default(false),
      quiet_start: time.default('18:30'),
      quiet_end: time.default('08:00'),
    }),
    async run(env, actor, a) {
      try {
        new Intl.DateTimeFormat('en', { timeZone: a.timezone })
      } catch {
        throw new AppError('INVALID_TIMEZONE', 'Choose an IANA time zone.')
      }
      if (a.quiet_end >= a.quiet_start || a.brief_at < a.quiet_end || a.brief_at >= a.quiet_start) {
        throw new AppError(
          'INVALID_SCHEDULE',
          'Choose the morning and evening limits, then a brief time within working hours.',
        )
      }
      await mutate(
        env,
        actor,
        [
          env.DB.prepare(
            `INSERT INTO schedules
        (org_id,user_id,timezone,brief_at,weekends,quiet_start,quiet_end) VALUES(?,?,?,?,?,?,?)
        ON CONFLICT(org_id,user_id) DO UPDATE SET paused=0,timezone=excluded.timezone,
        brief_at=excluded.brief_at,weekends=excluded.weekends,quiet_start=excluded.quiet_start,quiet_end=excluded.quiet_end`,
          ).bind(
            actor.orgId,
            actor.userId,
            a.timezone,
            a.brief_at,
            Number(a.weekends),
            a.quiet_start,
            a.quiet_end,
          ),
        ],
        'schedule',
        actor.userId,
        'schedules_set',
      )
      return { active: true, brief_at: a.brief_at, timezone: a.timezone }
    },
  },
  schedules_pause: {
    ...write,
    description:
      'Pause or resume your scheduled messages. Admins can switch off schedules for everyone via features_set.',
    input: z.strictObject({ paused: z.boolean().default(true) }),
    async run(env, actor, a) {
      await mutate(
        env,
        actor,
        [
          env.DB.prepare('UPDATE schedules SET paused=? WHERE org_id=? AND user_id=?').bind(
            Number(a.paused),
            actor.orgId,
            actor.userId,
          ),
        ],
        'schedule',
        actor.userId,
        'schedules_pause',
      )
      return { paused: a.paused }
    },
  },
  schedules_workday: {
    ...write,
    description: 'Manage weekend reminders for a project on a specific local date. Quiet hours still apply.',
    input: z.strictObject({ project_ref: z.string().min(1), date: z.iso.date(), enabled: z.boolean() }),
    async run(env, actor, a) {
      if (!['admin', 'owner', 'lead'].includes(actor.role)) throw unavailable()
      const { id } = await getVisibleEntity(env, actor, 'project', a.project_ref, true)
      const sql = a.enabled
        ? 'INSERT OR IGNORE INTO project_workdays VALUES(?,?,?)'
        : 'DELETE FROM project_workdays WHERE org_id=? AND project_id=? AND work_date=?'
      await mutate(
        env,
        actor,
        [env.DB.prepare(sql).bind(actor.orgId, id, a.date)],
        'project',
        id,
        'schedules_workday',
      )
      return { project_ref: id, date: a.date, enabled: a.enabled }
    },
  },
  reminders_snooze: {
    ...write,
    description: 'Snooze one of your tasks in all reminders until the specified instant.',
    input: z.strictObject({ task_ref: z.string().min(1), until: z.iso.datetime({ offset: true }) }),
    async run(env, actor, a) {
      const task = await getVisibleEntity(env, actor, 'task', a.task_ref)
      if (task.assignee_id !== actor.userId) throw unavailable()
      if (Date.parse(a.until) <= Date.now()) throw new AppError('INVALID_TIME', 'Choose a time in the future.')
      const until = new Date(a.until).toISOString()
      await mutate(
        env,
        actor,
        [
          env.DB.prepare(
            `INSERT INTO snoozes VALUES(?,?,?,?)
        ON CONFLICT(org_id,user_id,task_id) DO UPDATE SET until_at=excluded.until_at`,
          ).bind(actor.orgId, actor.userId, task.id, until),
        ],
        'task',
        task.id,
        'reminders_snooze',
      )
      return { task_ref: task.id, until }
    },
  },
  delivery_targets_set: {
    ...write,
    scope: 'org:admin',
    description:
      'Approve or revoke the pre-verified Dewee DM route for a member. No credentials or chat IDs are accepted.',
    input: z.strictObject({ member_email: z.email(), enabled: z.boolean() }),
    async run(env, actor, a) {
      admin(actor)
      const user = await env.DB.prepare(
        `SELECT m.user_id FROM memberships m JOIN users u ON m.user_id=u.id
        WHERE m.org_id=? AND m.active=1 AND u.email=? COLLATE NOCASE`,
      )
        .bind(actor.orgId, a.member_email)
        .first<string>('user_id')
      if (!user) throw unavailable()
      const target = await destination(env, actor.orgId, user)
      if (a.enabled && !target)
        throw new AppError(
          'CONNECT_REQUIRED',
          'Register a verified private Dewee destination for this member first.',
          409,
        )
      await mutate(
        env,
        actor,
        [
          env.DB.prepare(
            `INSERT INTO notification_targets VALUES(?,?,?,?,?)
        ON CONFLICT(org_id,user_id) DO UPDATE SET enabled=excluded.enabled,verified_by=excluded.verified_by,
        binding_digest=excluded.binding_digest`,
          ).bind(actor.orgId, user, Number(a.enabled), actor.userId, target?.digest ?? ''),
        ],
        'notification_target',
        user,
        'delivery_targets_set',
      )
      return { enabled: a.enabled }
    },
  },
  deliveries_status: {
    ...read,
    description:
      'Show your most recent reminder attempts. Accepted means gateway acceptance, not confirmation by the recipient.',
    input: z.strictObject({ limit: z.number().int().min(1).max(100).default(20) }),
    async run(env, actor, a) {
      const { results } = await env.DB.prepare(
        `SELECT id,kind,channel,status,updated_at,attempts,receipt FROM deliveries
        WHERE org_id=? AND user_id=? ORDER BY updated_at DESC LIMIT ?`,
      )
        .bind(actor.orgId, actor.userId, a.limit)
        .all()
      return { deliveries: results }
    },
  },
}
