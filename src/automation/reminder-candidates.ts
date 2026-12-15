import { type Actor, type Env, isEnabled } from '../shared.js'
import { orderDeadlines } from '../work/deadline-order.js'
import { visibility } from '../work/access.js'

export interface Schedule extends Actor {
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
  status: string
  progress: number
  version: number
  title: string
  project_name: string
  followup_at: string | null
  covered: string | null
  binding: string | null
  due_at: string | null
  due_date: string | null
  timezone: string
}
export interface Message {
  kind: string
  occurrence: string
  text: string
  tasks: Task[]
  covers?: { kind: string; deadline: string }
  binding?: string
}

function deadlineKey(t: Task) {
  return JSON.stringify([t.id, t.due_at, t.due_date, t.timezone])
}

function taskLabel(t: Task, brief = false) {
  // Keep a project or task name on one line even when copied from a spreadsheet.
  return (brief ? [t.title, t.project_name] : [t.project_name, t.title])
    .map((name) => name.replace(/\s+/g, ' ').trim())
    .join(' · ')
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

export const subscribers = `SELECT s.*,s.org_id AS orgId,s.user_id AS userId,u.email,u.locale,m.role,o.name AS company,
  (SELECT r.ref FROM reminder_preferences p JOIN private_reminder_routes r
   ON r.org_id=p.org_id AND r.user_id=p.user_id AND r.channel=p.channel AND p.binding_digest='private:'||r.ref
   WHERE p.org_id=s.org_id AND p.user_id=s.user_id AND r.state='paused' AND r.unlinking=0) AS pausedRef
  FROM schedules s JOIN memberships m ON s.org_id=m.org_id AND s.user_id=m.user_id
  JOIN organizations o ON o.id=s.org_id JOIN users u ON m.user_id=u.id WHERE m.active=1 AND s.paused=0`

export async function messages(env: Env, s: Schedule, now: Date): Promise<Message[]> {
  const { day, clock, weekend } = local(now, s.timezone)
  if (clock < s.quiet_end || clock >= s.quiet_start) return []
  const v = visibility(s, 'task', 't')
  const { results } = await env.DB.prepare(
    `SELECT t.id,t.title,p.name project_name,t.status,t.progress,t.version,t.due_at,t.due_date,t.timezone,
      f.until_at followup_at, f.binding,
      (SELECT group_concat(DISTINCT d.covered_kind) FROM deliveries d
       WHERE d.org_id=t.org_id AND d.user_id=t.assignee_id
       AND d.status IN ('accepted','unknown','failed') AND d.covered_deadline=json_array(t.id,t.due_at,t.due_date,t.timezone)) covered
    FROM tasks t JOIN projects p ON p.org_id=t.org_id AND t.project_id=p.id
    LEFT JOIN snoozes z ON z.org_id=t.org_id AND z.user_id=t.assignee_id AND z.task_id=t.id
    LEFT JOIN reminder_followups f ON f.org_id=z.org_id AND f.user_id=z.user_id AND f.task_id=z.task_id AND f.until_at=z.until_at
      AND (f.binding NOT LIKE 'private:%' OR EXISTS(SELECT 1 FROM reminder_preferences rp
         WHERE rp.org_id=f.org_id AND rp.user_id=f.user_id AND rp.binding_digest=f.binding))
    WHERE ${v.sql} AND t.assignee_id=? AND t.status NOT IN ('done','cancelled') AND t.archived=0 AND p.archived=0
      AND (? OR EXISTS (SELECT 1 FROM project_workdays w WHERE w.org_id=t.org_id AND w.project_id=p.id AND w.work_date=?))
      AND (z.until_at IS NULL OR z.until_at<=?) ORDER BY t.id`,
  )
    .bind(...v.params, s.userId, Number(!weekend || s.weekends), day, now.toISOString())
    .all<Task>()
  const ordered = orderDeadlines(results)
  const candidates: Message[] = []
  const vi = s.locale === 'vi'
  if (clock >= s.brief_at && results.length) {
    const intro = vi ? `Bạn còn ${results.length} việc đang mở.` : `You have ${results.length} open tasks.`
    const lines = ordered.slice(0, 4).map((t) => '• ' + taskLabel(t, true))
    candidates.push({ kind: 'brief', tasks: ordered, occurrence: day, text: [intro, ...lines].join('\n') })
  }
  const format = new Intl.DateTimeFormat(vi ? 'vi-VN' : 'en-GB', {
    timeZone: s.timezone,
    dateStyle: 'short',
    timeStyle: 'short',
  })
  for (const t of ordered) {
    const remaining = t.due_at ? Date.parse(t.due_at) - now.getTime() : null
    const late = remaining === null ? !!t.due_date && t.due_date < local(now, t.timezone).day : remaining <= 0
    const soon = remaining !== null && remaining <= 7200000
    const kind = late ? 'overdue' : soon ? 'upcoming' : 'followup'
    if (kind === 'followup' && !t.followup_at) continue
    // Rebuild this decision for both the scheduler and any older queued wake.
    // A requested repeat always has its own key, even while an old claim settles.
    const again = t.followup_at
    if (!again && t.covered?.split(',').includes(kind)) continue
    const title = again
      ? vi
        ? 'Nhắc lại'
        : 'Reminder'
      : late
        ? vi
          ? 'Đã quá hạn'
          : 'Overdue'
        : vi
          ? 'Sắp đến hạn'
          : 'Due soon'
    const when = t.due_at ? format.format(new Date(t.due_at)) : t.due_date
    candidates.push({
      tasks: [t],
      ...(again && t.binding ? { binding: t.binding } : {}),
      kind: again ? 'followup' : kind,
      occurrence: again ? JSON.stringify([t.id, again]) : deadlineKey(t),
      ...(again && kind !== 'followup' ? { covers: { kind, deadline: deadlineKey(t) } } : {}),
      text: [title, taskLabel(t), when].filter(Boolean).join(' · '),
    })
  }
  return candidates
}

export function currentSchedule(env: Env, who: Pick<Actor, 'orgId' | 'userId'>) {
  return env.DB.prepare(subscribers + ' AND s.org_id=? AND s.user_id=?')
    .bind(who.orgId, who.userId)
    .first<Schedule>()
}

export async function currentReminder(
  env: Env,
  who: Pick<Actor, 'orgId' | 'userId'>,
  msg: Pick<Message, 'kind' | 'occurrence'>,
  clock: () => Date,
) {
  const current = await currentSchedule(env, who)
  if (
    !current ||
    !(await isEnabled(env, who.orgId, 'schedules')) ||
    !(await isEnabled(env, who.orgId, 'tasks'))
  )
    return
  const fresh = (await messages(env, current, clock())).find(
    (m) => m.kind === msg.kind && m.occurrence === msg.occurrence,
  )
  if (fresh) return { actor: current, message: fresh }
}

// Only the transport holding the claim can mark which deadline this repeat
// also covers. A progress check remains read-only. Recheck after queueing,
// since the task may have changed while waiting for its agent.
export async function claimedReminder(
  env: Env,
  who: Pick<Actor, 'orgId' | 'userId'>,
  msg: Pick<Message, 'kind' | 'occurrence'>,
  clock: () => Date,
  deliveryId: string,
) {
  const fresh = await currentReminder(env, who, msg, clock)
  if (!fresh || msg.kind !== 'followup') return fresh
  const { covers } = fresh.message
  const claim = await env.DB.prepare(
    `UPDATE deliveries SET covered_kind=?,covered_deadline=?
     WHERE org_id=? AND user_id=? AND id=? AND kind='followup' AND occurrence=? AND status='sending'
       AND EXISTS (SELECT 1 FROM reminder_followups f WHERE f.org_id=deliveries.org_id
        AND f.user_id=deliveries.user_id AND f.task_id=json_extract(deliveries.occurrence,'$[0]')
        AND f.until_at=json_extract(deliveries.occurrence,'$[1]'))`,
  )
    .bind(covers?.kind ?? null, covers?.deadline ?? null, who.orgId, who.userId, deliveryId, msg.occurrence)
    .run()
  if (claim.meta.changes) return fresh
}
