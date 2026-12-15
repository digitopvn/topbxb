import type { Env } from '../shared.js'
import { claimedReminder, currentReminder, currentSchedule } from './reminder-candidates.js'
import { renderReminder, summary, type Action } from './reminder-content.js'
import { privateGateway } from './private-gateway.js'
import { resolveDestination } from './destinations.js'
import { reconcilePrivate } from './private-routes.js'

export type WakeConnection = { keyHash: string; ref: string; orgId: string; userId: string }
type Choice = { fallback: true } | { fallback: false; revision: string; action: Action }
type Job = {
  id: string
  kind: string
  occurrence: string
  attempts: number
  status: string
  checked_revision: string | null
  checked_version: number
  expires_at: string
}
const now = () => new Date()
const inactive = { status: 'inactive' } as const
const stale = { status: 'stale', next: 'Call reminder_check again before notifying.' } as const

function job(env: Env, c: WakeConnection, event: string) {
  return env.DB.prepare(
    `SELECT d.id,d.kind,d.occurrence,d.attempts,d.status,e.checked_revision,e.checked_version,e.expires_at
    FROM reminder_wake_events e JOIN deliveries d ON d.id=e.delivery_id AND d.wake_id=e.event_id
    JOIN active_reminder_wakes w ON w.key_hash=e.key_hash AND w.org_id=d.org_id AND w.user_id=d.user_id
    WHERE e.event_id=? AND e.key_hash=? AND w.ref=? AND w.org_id=? AND w.user_id=?`,
  )
    .bind(event, c.keyHash, c.ref, c.orgId, c.userId)
    .first<Job>()
}

export async function checkReminder(env: Env, c: WakeConnection, event: string) {
  const row = await job(env, c, event)
  if (!row || row.status !== 'awaiting_agent' || row.expires_at <= now().toISOString()) return inactive
  const schedule = await currentSchedule(env, c)
  if (!schedule) return inactive
  const routes = await reconcilePrivate(env, schedule, c.ref)
  if (routes.get(c.ref) !== 'active') return inactive
  const current = await currentReminder(env, c, row, now)
  if (!current) return inactive
  const { revision: fingerprint, ...data } = await summary(event, current)
  const stamp = now().toISOString()
  // Publish a small version instead of a secret-shaped hash. Concurrent reads of
  // the same snapshot share a version. A changed snapshot invalidates older reads.
  const result = await env.DB.prepare(
    `UPDATE reminder_wake_events SET checked_at=?,checked_revision=?,
      checked_version=CASE WHEN checked_version>0 AND checked_revision=? THEN checked_version ELSE checked_version+1 END
    WHERE event_id=? AND key_hash=? AND expires_at>? AND EXISTS
      (SELECT 1 FROM deliveries d JOIN active_reminder_wakes w ON w.org_id=d.org_id AND w.user_id=d.user_id
       WHERE d.wake_id=? AND d.id=? AND d.status='awaiting_agent' AND w.key_hash=? AND w.ref=?) RETURNING checked_version`,
  )
    .bind(stamp, fingerprint, fingerprint, event, c.keyHash, stamp, event, row.id, c.keyHash, c.ref)
    .first<{ checked_version: number }>()
  return result ? { status: 'ready', ...data, revision: 'v' + result.checked_version } : inactive
}

export function notifyReminder(env: Env, c: WakeConnection, event: string, revision: string, action: Action) {
  return sendWake(env, c, event, { fallback: false, revision, action }, now)
}

export async function sendWake(
  env: Env,
  c: WakeConnection,
  event: string,
  choice: Choice,
  clock: () => Date,
) {
  const row = await job(env, c, event)
  if (!row) return inactive
  if (row.status !== 'awaiting_agent') return { status: row.status }
  const stamp = clock().toISOString()
  const expired = row.expires_at <= stamp
  if (expired !== choice.fallback) return inactive
  if (
    !choice.fallback &&
    (!row.checked_revision || row.checked_version < 1 || choice.revision !== 'v' + row.checked_version)
  )
    return stale

  // The claim is exclusive even when two dispatches arrive together or an
  // agent is finishing just as the service takes over. Never retry a timeout.
  const acquired = await env.DB.prepare(
    `UPDATE deliveries SET status='sending',updated_at=?
    WHERE id=? AND wake_id=? AND status='awaiting_agent' AND org_id=? AND user_id=?
    AND EXISTS (SELECT 1 FROM reminder_wake_events e JOIN active_reminder_wakes w ON w.key_hash=e.key_hash
      WHERE e.event_id=? AND w.key_hash=? AND w.ref=? AND w.org_id=? AND w.user_id=?
       AND ((?=1 AND e.expires_at<=?) OR (?=0 AND e.expires_at>? AND e.checked_version=? AND e.checked_revision=?)))`,
  )
    .bind(
      stamp,
      row.id,
      event,
      c.orgId,
      c.userId,
      event,
      c.keyHash,
      c.ref,
      c.orgId,
      c.userId,
      Number(choice.fallback),
      stamp,
      Number(choice.fallback),
      stamp,
      row.checked_version,
      row.checked_revision,
    )
    .run()
  if (!acquired.meta.changes) return { status: 'not_claimed' }

  const finish = async (status: string, receipt?: string) => {
    if (status === 'retry' && row.attempts >= 3) status = 'failed'
    const retry = status === 'cancelled' ? 1 : status === 'retry' ? row.attempts * 5 : 0
    const time = clock()
    const result = await env.DB.batch([
      env.DB.prepare(
        `UPDATE deliveries SET status=?,receipt=?,updated_at=?,retry_at=?
        WHERE id=? AND org_id=? AND user_id=? AND wake_id=? AND status='sending'`,
      ).bind(
        status,
        receipt ?? null,
        time.toISOString(),
        retry ? new Date(time.getTime() + retry * 60000).toISOString() : null,
        row.id,
        c.orgId,
        c.userId,
        event,
      ),
      env.DB.prepare(
        `UPDATE reminder_wake_events SET decision=?
        WHERE event_id=? AND key_hash=? AND changes()=1`,
      ).bind(
        status === 'awaiting_agent' ? null : choice.fallback ? 'fallback' : choice.action,
        event,
        c.keyHash,
      ),
    ])
    if (!result[0].meta.changes) return { status: 'unknown' }
    return status === 'awaiting_agent' ? stale : { status }
  }

  const schedule = await currentSchedule(env, c)
  if (!schedule) return finish('cancelled')
  const destination = await resolveDestination(env, schedule, true)
  const target = destination?.target
  if (target?.kind !== 'private' || target.route.ref !== c.ref) return finish('cancelled')
  const fresh = await claimedReminder(env, c, row, clock, row.id)
  if (!fresh || (await job(env, c, event))?.status !== 'sending') return finish('cancelled')
  if (fresh.message.binding && fresh.message.binding !== target.digest) return finish('cancelled')
  if (!choice.fallback && (await summary(event, fresh)).revision !== row.checked_revision)
    return finish('awaiting_agent')
  const text = renderReminder(fresh, choice.fallback ? undefined : choice.action)
  let result
  try {
    const gateway = await privateGateway(env, fresh.actor)
    result = await gateway.deliver(target.route, row.id, text)
  } catch {
    return finish('unknown')
  }
  return finish(result.status, 'receipt' in result ? result.receipt : undefined)
}
