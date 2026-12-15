import { type Actor, type Env, isEnabled } from '../shared.js'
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
  due_at: string | null
  due_date: string | null
  timezone: string
}
export interface Message {
  kind: string
  occurrence: string
  text: string
  tasks: Task[]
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
    `SELECT t.id,t.title,t.status,t.progress,t.version,t.due_at,t.due_date,t.timezone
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
    candidates.push({ kind: 'brief', tasks: results, occurrence: day, text: [intro, ...lines].join('\n') })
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
      tasks: [t],
      kind: late ? 'overdue' : 'upcoming',
      occurrence: JSON.stringify([t.id, t.due_at, t.due_date, t.timezone]),
      text: `${title} · ${t.title} (${when})`,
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
