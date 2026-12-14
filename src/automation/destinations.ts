import { z } from 'zod'
import type { Actor, Env } from '../shared.js'
import { sha256, unavailable } from './common.js'

export const chatChannels = ['dewee', 'zalo_personal', 'discord'] as const
type Chat = (typeof chatChannels)[number]
export type Channel = Chat | 'email'

const legacy = z.object({
  url: z.url({ protocol: /^https$/ }),
  token: z.string().regex(/\S/),
  channel: z.string().regex(/\S/),
  chatId: z.string().regex(/\S/),
  kind: z.literal('dm'),
})
const dm = legacy.strict()
const routes = z.strictObject({
  dewee: z.unknown().optional(),
  zalo_personal: z.unknown().optional(),
  discord: z.unknown().optional(),
})

function hasRouteKeys(value: unknown) {
  return value !== null && typeof value === 'object' && chatChannels.some((key) => Object.hasOwn(value, key))
}
type Target = z.infer<typeof dm> & { digest: string; label: Chat }

// Only the private deployment configuration can supply a verified peer and its
// explicit channel label. Never infer the channel from an instance name or ID.
export async function configuredRoutes(env: Env, org: string, user: string) {
  const targets = new Map<Chat, Target>()
  if (!env.DEWEE_DESTINATIONS) return targets
  let entry: unknown
  try {
    entry = JSON.parse(env.DEWEE_DESTINATIONS)[org]?.[user]
  } catch {
    return targets
  }
  // Legacy entries allow operator metadata. Reserved route names always
  // indicate a wrapper and cannot be mixed with fields from a bare DM.
  const named: z.infer<typeof routes> | undefined = hasRouteKeys(entry)
    ? routes.safeParse(entry).data
    : { dewee: entry }
  if (!named) return targets
  for (const label of chatChannels) {
    const value = named[label]
    if (hasRouteKeys(value)) continue
    const result = (label === 'dewee' ? legacy : dm).safeParse(value)
    if (!result.success) continue
    const target = result.data
    const url = new URL(target.url)
    if (url.pathname !== '/v1/webhooks/message' || url.username || url.password || url.search || url.hash)
      continue
    // This tuple is also the digest of existing single-route approvals.
    const digest = await sha256(JSON.stringify([org, user, target.url, target.channel, target.chatId]))
    targets.set(label, { ...target, digest, label })
  }
  return targets
}

type Binding = {
  preferred: Channel | null
  pinned: string | null
  channel: Chat | null
  binding_digest: string | null
}

// Read approval and preference in one snapshot after resolving the current
// configuration. A changed or missing route never selects a different chat.
export async function resolveDestination(env: Env, actor: Actor, scheduled = false) {
  const configured = await configuredRoutes(env, actor.orgId, actor.userId)
  const whenSending = scheduled
    ? `AND m.role=? AND EXISTS (SELECT 1 FROM users u WHERE u.id=m.user_id AND u.email=?)
       AND EXISTS (SELECT 1 FROM schedules s WHERE s.org_id=m.org_id AND s.user_id=m.user_id AND s.paused=0)
       AND NOT EXISTS (SELECT 1 FROM feature_overrides f
         WHERE f.org_id=m.org_id AND f.feature IN ('schedules','tasks') AND f.enabled=0)`
    : ''
  const { results } = await env.DB.prepare(
    `SELECT p.channel preferred,p.binding_digest pinned,a.channel,a.binding_digest
     FROM memberships m
     LEFT JOIN reminder_preferences p ON p.org_id=m.org_id AND p.user_id=m.user_id
     LEFT JOIN approved_reminder_routes a ON a.org_id=m.org_id AND a.user_id=m.user_id
     WHERE m.org_id=? AND m.user_id=? AND m.active=1 ${whenSending}`,
  )
    .bind(actor.orgId, actor.userId, ...(scheduled ? [actor.role, actor.email] : []))
    .all<Binding>()
  const row = results[0]
  if (!row) return
  const approved = new Map<Chat, Target>()
  for (const [label, target] of configured) {
    if (results.some((r) => r.channel === label && r.binding_digest === target.digest))
      approved.set(label, target)
  }
  // A pre-existing legacy grant stays automatic until the member chooses.
  const preferred = row.preferred ?? (results.some((r) => r.channel === 'dewee') ? 'dewee' : 'email')
  const chat = preferred === 'email' ? undefined : approved.get(preferred)
  const target = row.pinned && row.pinned !== chat?.digest ? undefined : chat
  const email_connected = !!(env.EMAIL_TRANSPORT || (env.EMAIL_FROM && env.EMAIL))
  const effective = target?.label ?? (email_connected ? 'email' : 'unavailable')
  return {
    target,
    approved,
    status: { preferred, effective, available: ['email', ...approved.keys()], email_connected },
  }
}

export async function destinationStatus(env: Env, actor: Actor) {
  const current = await resolveDestination(env, actor)
  if (!current) throw unavailable()
  return current.status
}
