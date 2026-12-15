import type { Actor, Env } from '../shared.js'
import type { Message } from './reminder-candidates.js'
import { sendWake } from './reminder-agent.js'

// Let an agent check the work before the original private service takes over.
// Both paths must win the same conditional claim before contacting the gateway.
const graceMs = 5 * 60_000

export async function queueWake(env: Env, member: Actor, msg: Message, now: Date) {
  const db = env.DB
  const event = crypto.randomUUID()
  const stamp = now.toISOString()
  const expires = new Date(now.getTime() + graceMs).toISOString()
  const { orgId, userId } = member
  const [queued] = await db.batch([
    db
      .prepare(
        `INSERT INTO deliveries
        (id,org_id,user_id,kind,occurrence,channel,status,updated_at,wake_id,wake_ref)
        SELECT ?,org_id,user_id,?,?,channel,'awaiting_agent',?,?,ref
        FROM active_reminder_wakes WHERE org_id=? AND user_id=?
        ON CONFLICT(org_id,user_id,kind,occurrence) DO UPDATE SET
         status=excluded.status,channel=excluded.channel,wake_id=excluded.wake_id,wake_ref=excluded.wake_ref,
         updated_at=excluded.updated_at,attempts=attempts+1,retry_at=NULL
        WHERE status IN ('retry','not_connected','cancelled') AND retry_at<=?
          AND (deliveries.wake_ref IS NULL OR deliveries.wake_ref=excluded.wake_ref)`,
      )
      .bind(crypto.randomUUID(), msg.kind, msg.occurrence, stamp, event, orgId, userId, stamp),
    db
      .prepare(
        `INSERT INTO reminder_wake_events(event_id,delivery_id,key_hash,created_at,expires_at)
        SELECT d.wake_id,d.id,w.key_hash,?,? FROM deliveries d JOIN active_reminder_wakes w
        ON w.org_id=d.org_id AND w.user_id=d.user_id
        WHERE d.org_id=? AND d.user_id=? AND d.kind=? AND d.occurrence=? AND d.wake_id=?`,
      )
      .bind(stamp, expires, orgId, userId, msg.kind, msg.occurrence, event),
  ])
  return queued.meta.changes > 0
}

export async function recoverWakes(env: Env, clock: () => Date) {
  const now = clock()
  const { results } = await env.DB.prepare(
    `SELECT e.event_id, w.key_hash, w.ref, d.org_id, d.user_id
    FROM deliveries d JOIN reminder_wake_events e ON e.event_id=d.wake_id AND d.id=e.delivery_id
    LEFT JOIN active_reminder_wakes w ON w.key_hash=e.key_hash AND w.org_id=d.org_id AND w.user_id=d.user_id
    WHERE d.status='awaiting_agent' AND e.expires_at<=? ORDER BY e.expires_at LIMIT 12`,
  )
    .bind(now.toISOString())
    .all<{ event_id: string; key_hash: string | null; ref: string; org_id: string; user_id: string }>()
  for (const row of results) {
    if (row.key_hash) {
      const connection = { keyHash: row.key_hash, ref: row.ref, orgId: row.org_id, userId: row.user_id }
      await sendWake(env, connection, row.event_id, { fallback: true }, clock)
    } else {
      // Never redirect an in-flight reminder after a change of route or a pause.
      await env.DB.prepare(
        `UPDATE deliveries SET status='cancelled', updated_at=?, retry_at=?
        WHERE wake_id=? AND org_id=? AND user_id=? AND status='awaiting_agent'`,
      )
        .bind(
          now.toISOString(),
          new Date(now.getTime() + 60000).toISOString(),
          row.event_id,
          row.org_id,
          row.user_id,
        )
        .run()
    }
  }
  // Keep delivery receipts independently of the short-lived polling history.
  await env.DB.prepare(
    `DELETE FROM reminder_wake_events WHERE seq IN
    (SELECT e.seq FROM reminder_wake_events e JOIN deliveries d ON d.id=e.delivery_id
     WHERE e.expires_at<? AND d.status NOT IN ('awaiting_agent','sending') LIMIT 100)`,
  )
    .bind(new Date(now.getTime() - 7 * 86400000).toISOString())
    .run()
}
