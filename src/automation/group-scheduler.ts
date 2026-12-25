import { z } from 'zod'
import { type Env, isEnabled } from '../shared.js'
import { groupDigest, localTime, type Locale } from './group-digest.js'
import { type GroupRoute, groupRoutes } from './group-routes.js'

export interface GroupBinding {
  org_id: string
  name: string
  projects: string
  timezone: string
  brief_at: string
  weekends: number
  locale: Locale
  binding_digest: string
  version: number
}

// A digest that missed its morning is stale. Skip it instead of posting at night.
const windowMinutes = 240
const minutes = (clock: string) => Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3))

async function send(route: GroupRoute, key: string, content: string) {
  try {
    const response = await fetch(route.url, {
      method: 'POST',
      // Handle 3xx as failure without forwarding credentials.
      redirect: 'manual',
      signal: AbortSignal.timeout(10_000),
      headers: {
        Authorization: 'Bearer ' + route.token,
        'Idempotency-Key': key,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        channel_name: route.channel,
        chat_id: route.chatId,
        peer_kind: 'group',
        content,
      }),
    })
    if (
      response.status === 429 ||
      (response.status === 503 && response.headers.get('Dewee-Delivery-State') === 'not-attempted')
    )
      return { status: 'retry' as const }
    if (response.ok) {
      const receipt = z
        .object({
          status: z.literal('sent'),
          call_id: z.uuid(),
          chat_id: z.literal(route.chatId),
          channel_name: z.literal(route.channel),
        })
        .parse(await response.json())
      return { status: 'accepted' as const, receipt: receipt.call_id }
    }
    if ([400, 401, 403, 404, 415, 501].includes(response.status)) return { status: 'failed' as const }
  } catch {
    // The gateway may have posted it. Never send the same day twice.
  }
  return { status: 'unknown' as const }
}

async function post(env: Env, binding: GroupBinding, route: GroupRoute, day: string, now: Date) {
  const { org_id: orgId, name } = binding
  const digest = await groupDigest(
    env,
    orgId,
    JSON.parse(binding.projects) as string[],
    binding.timezone,
    binding.locale,
    now,
  )
  // Removing or changing the grant while composing stops this send.
  const current = await env.DB.prepare(
    'SELECT 1 FROM group_reminders WHERE org_id=? AND name=? AND version=? AND binding_digest=?',
  )
    .bind(orgId, name, binding.version, binding.binding_digest)
    .first()
  if (!current) return { status: 'failed' }
  if (!digest.open) return { status: 'empty' }
  return send(route, ['group', orgId, day, route.digest.slice(0, 16)].join(':'), digest.text)
}

async function deliver(env: Env, binding: GroupBinding, now: Date) {
  const { org_id: orgId, name } = binding
  const { day, clock, weekend } = localTime(now, binding.timezone)
  const late = minutes(clock) - minutes(binding.brief_at)
  if (late < 0 || late >= windowMinutes || (weekend && !binding.weekends)) return
  const route = (await groupRoutes(env, orgId)).get(name)
  if (route?.digest !== binding.binding_digest) return
  for (const feature of ['schedules', 'projects', 'tasks'])
    if (!(await isEnabled(env, orgId, feature))) return
  const stamp = now.toISOString()
  const reserved = await env.DB.prepare(
    `INSERT INTO group_reminder_sends(org_id,name,local_date,status,updated_at) VALUES(?,?,?,'sending',?)
     ON CONFLICT(org_id,name,local_date) DO UPDATE SET status='sending',attempts=attempts+1,updated_at=excluded.updated_at
     WHERE status='retry' AND retry_at<=?
     RETURNING attempts`,
  )
    .bind(orgId, name, day, stamp, stamp)
    .first<{ attempts: number }>()
  if (!reserved) return
  let result: { status: string; receipt?: string }
  try {
    result = await post(env, binding, route, day, now)
  } catch (error) {
    // Nothing left this service, so a later tick may try again.
    console.error('group reminder could not be composed', error instanceof Error ? error.name : 'unknown')
    result = { status: 'retry' }
  }
  const status = result.status === 'retry' && reserved.attempts >= 3 ? 'failed' : result.status
  await env.DB.prepare(
    `UPDATE group_reminder_sends SET status=?,receipt=?,retry_at=?,updated_at=?
     WHERE org_id=? AND name=? AND local_date=? AND status='sending'`,
  )
    .bind(
      status,
      result.receipt ?? null,
      new Date(now.getTime() + reserved.attempts * 5 * 60000).toISOString(),
      stamp,
      orgId,
      name,
      day,
    )
    .run()
}

export async function runGroupReminders(env: Env, now: Date) {
  const before = (ms: number) => new Date(now.getTime() - ms).toISOString()
  // A crash after dispatch cannot safely be replayed.
  await env.DB.prepare(
    "UPDATE group_reminder_sends SET status='unknown' WHERE status='sending' AND updated_at<?",
  )
    .bind(before(600000))
    .run()
  // Once the morning window has closed no retry will happen.
  await env.DB.prepare(
    "UPDATE group_reminder_sends SET status='failed' WHERE status='retry' AND updated_at<?",
  )
    .bind(before(windowMinutes * 60000))
    .run()
  const { results } = await env.DB.prepare('SELECT * FROM group_reminders').all<GroupBinding>()
  // One company's bad record must not hold back the others.
  let failed = false
  for (const binding of results)
    await deliver(env, binding, now).catch(() => {
      failed = true
    })
  if (failed) throw new Error('A group reminder failed.')
}
