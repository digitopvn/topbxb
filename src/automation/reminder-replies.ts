import { AppError, mutate, type Actor, type Env } from '../shared.js'
import { getVisibleEntity, local, visibility } from '../work/access.js'
import { unavailable } from './common.js'
import { currentSchedule } from './reminder-candidates.js'
import { resolveDestination } from './destinations.js'

export async function snooze(
  env: Env,
  actor: Actor,
  input: { task_ref: string; until: string; remind: boolean },
) {
  const task = await getVisibleEntity(env, actor, 'task', input.task_ref)
  if (task.assignee_id !== actor.userId || ['done', 'cancelled'].includes(task.status)) throw unavailable()
  if (Date.parse(input.until) <= Date.now())
    throw new AppError(
      'INVALID_TIME',
      local(actor, 'Choose a future time.', 'Hãy chọn một giờ trong tương lai.'),
    )
  const until = new Date(input.until).toISOString()
  const { orgId, userId } = actor
  const v = visibility(actor, 'task', 't')
  const statements = [
    env.DB.prepare(
      `INSERT INTO snoozes (org_id,user_id,task_id,until_at)
      SELECT t.org_id,t.assignee_id,t.id,? FROM tasks t JOIN projects p ON p.id=t.project_id AND p.org_id=t.org_id
      WHERE ${v.sql} AND t.id=? AND t.version=? AND t.assignee_id=? AND t.archived=0 AND p.archived=0
        AND t.status NOT IN ('done','cancelled')
        AND (?=0 OR EXISTS(SELECT 1 FROM schedules s WHERE s.org_id=t.org_id AND s.user_id=t.assignee_id AND s.paused=0))
      ON CONFLICT(org_id,user_id,task_id) DO UPDATE SET until_at=excluded.until_at`,
    ).bind(until, ...v.params, task.id, task.version, userId, +input.remind),
    env.DB.prepare('DELETE FROM reminder_followups WHERE org_id=? AND user_id=? AND task_id=?').bind(
      orgId,
      userId,
      task.id,
    ),
  ]
  let channel
  if (input.remind) {
    if (!(await currentSchedule(env, actor)))
      throw new AppError(
        'SCHEDULE_INACTIVE',
        local(
          actor,
          'Start or resume your reminders first.',
          'Hãy bật hoặc tiếp tục lịch nhắc cá nhân trước.',
        ),
      )
    const destination = await resolveDestination(env, actor)
    if (!destination) throw unavailable()
    channel = destination.status.effective
    if (channel === 'unavailable')
      throw new AppError(
        'DESTINATION_UNAVAILABLE',
        local(
          actor,
          'Reconnect your reminder destination first.',
          'Hãy kết nối lại nơi nhận lời nhắc trước.',
        ),
      )
    statements.push(
      env.DB.prepare(
        'INSERT INTO reminder_followups(org_id,user_id,task_id,until_at,binding) VALUES(?,?,?,?,?)',
      ).bind(orgId, userId, task.id, until, destination.target?.digest ?? 'email'),
    )
  }
  await mutate(env, actor, statements, 'task', task.id, 'reminders_snooze')
  return {
    task_ref: task.id,
    until,
    remind: input.remind,
    ...(channel ? { channel, respects_working_hours: true } : {}),
  }
}

// Only a personal caller can request current task context. Keep occurrence keys,
// route handles and historic assignees out of both the result and model context.
export async function deliveries(env: Env, actor: Actor, input: { limit: number; include_task: boolean }) {
  const { results } = await env.DB.prepare(
    `SELECT d.id,d.kind,d.channel,d.status,d.updated_at,d.attempts,d.receipt,
       e.checked_at AS agent_checked_at,e.decision AS reminder_action,
       CASE WHEN d.status='accepted' AND d.kind IN ('overdue','upcoming','followup')
         AND json_valid(d.occurrence) THEN json_extract(d.occurrence,'$[0]') END AS task_id
     FROM deliveries d LEFT JOIN reminder_wake_events e ON e.event_id=d.wake_id AND e.delivery_id=d.id
     WHERE d.org_id=? AND d.user_id=? ORDER BY d.updated_at DESC,d.id LIMIT ?`,
  )
    .bind(actor.orgId, actor.userId, input.limit)
    .all()
  const ids = [...new Set(results.map((d) => d.task_id).filter(Boolean))]
  const tasks = new Map()
  if (input.include_task && ids.length) {
    const v = visibility(actor, 'task', 't')
    const visible = await env.DB.prepare(
      `SELECT t.id ref,t.title,p.name project_name,t.status,t.progress,t.due_at,t.due_date,t.timezone,t.version
       FROM tasks t JOIN projects p ON p.org_id=t.org_id AND p.id=t.project_id
       WHERE ${v.sql} AND t.assignee_id=? AND t.archived=0 AND p.archived=0 AND t.status NOT IN ('done','cancelled')
       AND t.id IN (SELECT value FROM json_each(?))`,
    )
      .bind(...v.params, actor.userId, JSON.stringify(ids))
      .all()
    for (const t of visible.results) tasks.set(t.ref, t)
  }
  return {
    deliveries: results.map(({ task_id, ...d }) =>
      tasks.has(task_id) ? { ...d, task: tasks.get(task_id) } : d,
    ),
  }
}
