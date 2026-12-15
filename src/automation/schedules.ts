import { z } from 'zod'
import { AppError, mutate, type Tool } from '../shared.js'
import { getVisibleEntity } from '../work/access.js'
import { unavailable } from './common.js'
import { destinationStatus } from './destinations.js'
import { selectDestination } from './destination-tools.js'
import { privateChannels } from './private-gateway.js'

const time = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/)
const read = { scope: 'work:read', feature: 'schedules' }
const write = { ...read, scope: 'work:write', write: true }

export const scheduleTools: Record<string, Tool> = {
  schedules_list: {
    ...read,
    description: 'Show your private schedule and whether a Dewee agent checks progress before reminders.',
    input: z.strictObject({}),
    async run(env, actor) {
      const schedule = await env.DB.prepare(
        `SELECT paused,timezone,brief_at,weekends,quiet_start,quiet_end
        FROM schedules WHERE org_id=? AND user_id=?`,
      )
        .bind(actor.orgId, actor.userId)
        .first()
      const destination = await destinationStatus(env, actor)
      const review = await env.DB.prepare(
        'SELECT 1 FROM active_reminder_wakes WHERE org_id=? AND user_id=? AND channel=?',
      )
        .bind(actor.orgId, actor.userId, destination.effective)
        .first()
      return { schedule, active: schedule?.paused === 0, destination, agent_review: !!review }
    },
  },
  schedules_set: {
    ...write,
    description:
      'Start or replace your personal schedule using local 24-hour times. Set private_channel only to enable reminders on one confirmed personal chat in the same step. Omit it to keep your current destination. Confirm the returned hours, weekend setting and effective channel in chat. On a replay receipt, use schedules_list to check the current settings.',
    input: z.strictObject({
      private_channel: z.enum(privateChannels).optional(),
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
      const preference = a.private_channel
        ? await selectDestination(env, actor, a.private_channel, true)
        : undefined
      const destination = preference ? undefined : await destinationStatus(env, actor)
      await mutate(
        env,
        actor,
        [
          ...(preference ? [preference] : []),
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
      return {
        active: true,
        brief_at: a.brief_at,
        weekends: a.weekends,
        quiet_start: a.quiet_start,
        quiet_end: a.quiet_end,
        timezone: a.timezone,
        destination: destination ?? (await destinationStatus(env, actor)),
      }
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
      if (Date.parse(a.until) <= Date.now())
        throw new AppError('INVALID_TIME', 'Choose a time in the future.')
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
  deliveries_status: {
    ...read,
    description:
      'Show your most recent reminder attempts. Accepted means gateway acceptance, not confirmation by the recipient.',
    input: z.strictObject({ limit: z.number().int().min(1).max(100).default(20) }),
    async run(env, actor, a) {
      const { results } = await env.DB.prepare(
        `SELECT d.id,d.kind,d.channel,d.status,d.updated_at,d.attempts,d.receipt,
          e.checked_at AS agent_checked_at,e.decision AS reminder_action
          FROM deliveries d LEFT JOIN reminder_wake_events e ON e.event_id=d.wake_id AND e.delivery_id=d.id
          WHERE d.org_id=? AND d.user_id=? ORDER BY d.updated_at DESC LIMIT ?`,
      )
        .bind(actor.orgId, actor.userId, a.limit)
        .all()
      return { deliveries: results }
    },
  },
}
