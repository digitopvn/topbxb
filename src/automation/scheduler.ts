import { type Env, isEnabled } from '../shared.js'
import { subscribers, messages, claimedReminder, type Message, type Schedule } from './reminder-candidates.js'
import { queueWake, recoverWakes } from './reminder-queue.js'
import { dispatch } from './dispatch.js'
import { reconcilePrivate } from './private-routes.js'
import { reminderCompany } from './private-gateway.js'

async function deliver(env: Env, s: Schedule, msg: Message, clock: () => Date) {
  const now = clock()
  const stamp = now.toISOString()
  if (await queueWake(env, s, msg, now)) return
  const reserved = await env.DB.prepare(
    `INSERT INTO deliveries
    (id,org_id,user_id,kind,occurrence,channel,status,updated_at) VALUES(?,?,?,?,?,?,'sending',?)
    ON CONFLICT(org_id,user_id,kind,occurrence) DO UPDATE SET status='sending',wake_id=NULL,updated_at=excluded.updated_at,
    attempts=attempts+1 WHERE status IN ('retry','not_connected','cancelled') AND wake_ref IS NULL AND retry_at<=?
    RETURNING id,attempts`,
  )
    .bind(crypto.randomUUID(), s.orgId, s.userId, msg.kind, msg.occurrence, 'none', stamp, stamp)
    .first<{ id: string; attempts: number }>()
  if (!reserved) return
  // Rebuild the claimed occurrence before each transport attempt. A brief
  // may still be due after a task is reassigned, but its contents must change.
  const result = await dispatch(env, reserved.id, async () => {
    const fresh = await claimedReminder(env, s, msg, clock, reserved.id)
    if (fresh)
      return {
        actor: fresh.actor,
        binding: fresh.message.binding,
        content: reminderCompany(fresh.actor.company) + '\n' + fresh.message.text,
      }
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
  await recoverWakes(env, clock)
  const { results } = await env.DB.prepare(subscribers).all<Schedule>()
  const enabled = new Map<string, boolean>()
  for (const schedule of results) {
    if (!enabled.has(schedule.orgId))
      enabled.set(schedule.orgId, await isEnabled(env, schedule.orgId, 'schedules'))
    if (!enabled.get(schedule.orgId)) continue
    const candidates = await messages(env, schedule, now)
    if (!candidates.length) continue
    // A member can resume in Dewee without reopening TOPBXB. Refresh only
    // the pin before filtering retries, or a pause could hide them forever.
    if (schedule.pausedRef)
      await reconcilePrivate(env, { ...schedule, feature: 'schedules' }, schedule.pausedRef)
    const history = await env.DB.prepare(
      `SELECT kind,occurrence FROM deliveries WHERE org_id=? AND user_id=?
      AND (status NOT IN ('retry','not_connected','cancelled') OR retry_at>?
       OR (wake_ref IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM active_reminder_wakes w WHERE w.org_id=deliveries.org_id AND w.user_id=deliveries.user_id
        AND w.ref=deliveries.wake_ref)))`,
    )
      .bind(schedule.orgId, schedule.userId, now.toISOString())
      .all<{ kind: string; occurrence: string }>()
    const seen = new Set(history.results.map((r) => r.kind + r.occurrence))
    const due = candidates.filter((m) => !seen.has(m.kind + m.occurrence)).slice(0, 5)
    for (const message of due) {
      await deliver(env, schedule, message, clock)
    }
  }
}
