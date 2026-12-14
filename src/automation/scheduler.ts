import { type Actor, type Env, isEnabled } from '../shared.js'
import { visibility } from '../work/access.js'
import { dispatch } from './dispatch.js'
import { reconcilePrivate } from './private-routes.js'
import { reminderCompany } from './private-gateway.js'

interface Schedule extends Actor {
  company: string
  pausedRef: string | null
  timezone: string
  quiet_start: string
  quiet_end: string
  brief_at: string
  weekends: number
}
interface Task {
  id: string
  title: string
  due_at: string | null
  due_date: string | null
  timezone: string
}
interface Message {
  kind: string
  occurrence: string
  text: string
}

function local(now: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    hourCycle: 'h23',
    hour: '2-digit',
    minute: '2-digit',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short',
  }).formatToParts(now)
  const p = Object.fromEntries(parts.map(({ type, value }) => [type, value]))
  return {
    day: [p.year, p.month, p.day].join('-'),
    clock: [p.hour, p.minute].join(':'),
    weekend: ['Sat', 'Sun'].includes(p.weekday),
  }
}

const subscribers = `SELECT s.*,s.org_id AS orgId,s.user_id AS userId,u.email,u.locale,m.role,o.name AS company,
  (SELECT r.ref FROM reminder_preferences p JOIN private_reminder_routes r
   ON r.org_id=p.org_id AND r.user_id=p.user_id AND r.channel=p.channel AND p.binding_digest='private:'||r.ref
   WHERE p.org_id=s.org_id AND p.user_id=s.user_id AND r.state='paused' AND r.unlinking=0) AS pausedRef
  FROM schedules s JOIN memberships m ON s.org_id=m.org_id AND s.user_id=m.user_id
  JOIN organizations o ON o.id=s.org_id JOIN users u ON m.user_id=u.id WHERE m.active=1 AND s.paused=0`

async function messages(env: Env, s: Schedule, now: Date): Promise<Message[]> {
  const { day, clock, weekend } = local(now, s.timezone)
  if (clock < s.quiet_end || clock >= s.quiet_start) return []
  const v = visibility(s, 'task', 't')
  const { results } = await env.DB.prepare(
    `SELECT t.id,t.title,t.due_at,t.due_date,t.timezone
    FROM tasks t JOIN projects p ON p.org_id=t.org_id AND t.project_id=p.id
    WHERE ${v.sql} AND t.assignee_id=? AND t.status NOT IN ('done','cancelled') AND t.archived=0 AND p.archived=0
      AND (? OR EXISTS (SELECT 1 FROM project_workdays w WHERE w.org_id=t.org_id AND w.project_id=p.id AND w.work_date=?))
      AND NOT EXISTS (SELECT 1 FROM snoozes z WHERE z.org_id=t.org_id AND z.user_id=t.assignee_id
        AND z.task_id=t.id AND z.until_at>?) ORDER BY COALESCE(t.due_at,t.due_date,'9999'),t.id`,
  )
    .bind(...v.params, s.userId, Number(!weekend || s.weekends), day, now.toISOString())
    .all<Task>()
  const candidates: Message[] = []
  const vi = s.locale === 'vi'
  if (clock >= s.brief_at && results.length) {
    const intro = vi ? `Bạn còn ${results.length} việc đang mở.` : `You have ${results.length} open tasks.`
    const lines = results.slice(0, 4).map((t) => '• ' + t.title)
    candidates.push({ kind: 'brief', occurrence: day, text: [intro, ...lines].join('\n') })
  }
  for (const t of results) {
    if (!t.due_at && !t.due_date) continue
    const remaining = t.due_at ? Date.parse(t.due_at) - now.getTime() : null
    const late = remaining === null ? t.due_date! < local(now, t.timezone).day : remaining <= 0
    // All-day work has no clock deadline. It appears in the brief, then becomes overdue the following day.
    if (!late && (remaining === null || remaining > 7200000)) continue
    const title = late ? (vi ? 'Đã quá hạn' : 'Overdue') : vi ? 'Sắp đến hạn' : 'Due soon'
    const when = t.due_at
      ? new Date(t.due_at).toLocaleString(vi ? 'vi-VN' : 'en-GB', { timeZone: s.timezone })
      : t.due_date
    candidates.push({
      kind: late ? 'overdue' : 'upcoming',
      occurrence: JSON.stringify([t.id, t.due_at, t.due_date, t.timezone]),
      text: `${title} · ${t.title} (${when})`,
    })
  }
  return candidates
}

async function deliver(env: Env, s: Schedule, msg: Message, clock: () => Date) {
  const now = clock()
  const stamp = now.toISOString()
  const reserved = await env.DB.prepare(
    `INSERT INTO deliveries
    (id,org_id,user_id,kind,occurrence,channel,status,updated_at) VALUES(?,?,?,?,?,?,'sending',?)
    ON CONFLICT(org_id,user_id,kind,occurrence) DO UPDATE SET status='sending',updated_at=excluded.updated_at,
    attempts=attempts+1 WHERE status IN ('retry','not_connected','cancelled') AND retry_at<=?
    RETURNING id,attempts`,
  )
    .bind(crypto.randomUUID(), s.orgId, s.userId, msg.kind, msg.occurrence, 'none', stamp, stamp)
    .first<{ id: string; attempts: number }>()
  if (!reserved) return
  // Rebuild the claimed occurrence before each transport attempt. A brief
  // may still be due after a task is reassigned, but its contents must change.
  const result = await dispatch(env, reserved.id, async () => {
    const current = await env.DB.prepare(subscribers + ' AND s.org_id=? AND s.user_id=?')
      .bind(s.orgId, s.userId)
      .first<Schedule>()
    if (
      !current ||
      !(await isEnabled(env, s.orgId, 'schedules')) ||
      !(await isEnabled(env, s.orgId, 'tasks'))
    )
      return
    const fresh = (await messages(env, current, clock())).find(
      (m) => m.kind === msg.kind && m.occurrence === msg.occurrence,
    )
    if (fresh) return { actor: current, content: reminderCompany(current.company) + '\n' + fresh.text }
  })
  const status = result.status === 'retry' && reserved.attempts >= 3 ? 'failed' : result.status
  const delay = status === 'not_connected' ? 30 : status === 'retry' ? reserved.attempts * 5 : 1
  const retry = new Date(now.getTime() + delay * 60000).toISOString()
  await env.DB.prepare(
    `UPDATE deliveries SET channel=?,status=?,receipt=?,retry_at=?,updated_at=?
    WHERE org_id=? AND id=? AND status='sending'`,
  )
    .bind(result.channel, status, result.receipt ?? null, retry, stamp, s.orgId, reserved.id)
    .run()
}

export async function runScheduled(env: Env, at?: Date): Promise<void> {
  const clock = () => at ?? new Date()
  const now = clock()
  // A crash after dispatch cannot safely be replayed. Keep the receipt unresolved for reconciliation.
  await env.DB.prepare("UPDATE deliveries SET status='unknown' WHERE status='sending' AND updated_at<?")
    .bind(new Date(now.getTime() - 600000).toISOString())
    .run()
  const { results } = await env.DB.prepare(subscribers).all<Schedule>()
  const enabled = new Map<string, boolean>()
  for (const schedule of results) {
    if (!enabled.has(schedule.orgId))
      enabled.set(schedule.orgId, await isEnabled(env, schedule.orgId, 'schedules'))
    if (!enabled.get(schedule.orgId)) continue
    const candidates = await messages(env, schedule, now)
    if (!candidates.length) continue
    const history = await env.DB.prepare(
      `SELECT kind,occurrence FROM deliveries WHERE org_id=? AND user_id=?
      AND (status NOT IN ('retry','not_connected','cancelled') OR retry_at>?)`,
    )
      .bind(schedule.orgId, schedule.userId, now.toISOString())
      .all<{ kind: string; occurrence: string }>()
    const seen = new Set(history.results.map((r) => r.kind + r.occurrence))
    const due = candidates.filter((m) => !seen.has(m.kind + m.occurrence)).slice(0, 5)
    // A member can resume in Dewee without reopening TOPBXB. Refresh only
    // their paused pin before claiming work and rechecking task visibility.
    if (due.length && schedule.pausedRef)
      await reconcilePrivate(env, { ...schedule, feature: 'schedules' }, schedule.pausedRef)
    for (const message of due) {
      await deliver(env, schedule, message, clock)
    }
  }
}
