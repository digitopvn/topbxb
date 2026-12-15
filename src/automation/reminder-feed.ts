import type { ServerExtension } from '@modelcontextprotocol/server'
import { z } from 'zod'
import type { Env } from '../shared.js'
import type { WakeConnection } from './reminder-agent.js'

const name = 'reminder.due'
const parameters = z.object({
  name: z.literal(name),
  arguments: z.strictObject({}).optional(),
  cursor: z.string().max(120).nullish(),
  maxAgeMs: z.number().int().nonnegative().optional(),
  maxEvents: z.number().int().positive().optional(),
})

// Hide the shared database sequence and bind each position to one private route.
// Keeping the sequence in the cursor also allows old event rows to be pruned.
async function positions(env: Env, { keyHash, orgId, userId, ref }: WakeConnection) {
  const scope = JSON.stringify([name, env.AUTH_SECRET, keyHash, orgId, userId, ref])
  const material = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(scope))
  const key = await crypto.subtle.importKey('raw', material, 'AES-GCM', false, ['encrypt', 'decrypt'])
  return {
    async encode(seq: number) {
      const iv = crypto.getRandomValues(new Uint8Array(12))
      const bytes = new ArrayBuffer(8)
      new DataView(bytes).setBigUint64(0, BigInt(seq))
      const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes)
      return btoa(String.fromCharCode(...iv, ...new Uint8Array(ciphertext)))
    },
    async decode(cursor: string) {
      if (!/^[a-zA-Z0-9+/]{48}$/.test(cursor)) return
      const bytes = Uint8Array.from(atob(cursor), (c) => c.charCodeAt(0))
      const cipher = { name: 'AES-GCM', iv: bytes.slice(0, 12) }
      const plain = await crypto.subtle.decrypt(cipher, key, bytes.slice(12)).catch(() => null)
      if (plain) return Number(new DataView(plain).getBigUint64(0))
    },
  }
}

type PageRow = {
  active: number
  tail: number
  pruned_seq: number
  skipped: number | null
} & ({ seq: null } | { seq: number; event_id: string; created_at: string })

async function poll(env: Env, connection: WakeConnection, input: z.infer<typeof parameters>) {
  const { keyHash, orgId, userId } = connection
  const { encode, decode } = await positions(env, connection)
  const after = input.cursor ? await decode(input.cursor) : undefined
  const nextPollMs = 15000
  const now = Date.now()
  const stamp = new Date(now).toISOString()
  const since = input.maxAgeMs == null ? '' : new Date(now - Math.min(input.maxAgeMs, now)).toISOString()
  const limit = Math.min(input.maxEvents ?? 50, 100)
  // Read the pause marker, durable tail and page in one snapshot. A paused feed must
  // hold its cursor even when polling races a preference change or a receipt.
  const page = await env.DB.prepare(
    `WITH feed AS (
       SELECT c.key_hash,c.pruned_seq,
         MAX(c.pruned_seq,COALESCE((SELECT MAX(seq) FROM reminder_wake_events WHERE key_hash=c.key_hash),0)) AS tail,
         EXISTS(SELECT 1 FROM active_reminder_wakes WHERE key_hash=c.key_hash AND ref=c.route_ref) AS active,
         (SELECT MIN(seq) FROM reminder_wake_events WHERE key_hash=c.key_hash AND seq>?
           AND (expires_at<=? OR created_at<?)) AS skipped
       FROM reminder_wake_connections c WHERE c.key_hash=? AND c.route_ref=?
     ), pending AS (
       SELECT e.seq,e.event_id,e.created_at FROM feed f
       JOIN reminder_wake_events e ON e.key_hash=f.key_hash
       JOIN deliveries d ON d.id=e.delivery_id AND d.wake_id=e.event_id
         AND d.org_id=? AND d.user_id=? AND d.status='awaiting_agent'
       WHERE f.active=1 AND e.seq>? AND e.expires_at>? AND e.created_at>=?
       ORDER BY e.seq LIMIT ?
     )
     SELECT f.active,f.tail,f.pruned_seq,f.skipped,p.seq,p.event_id,p.created_at
     FROM feed f LEFT JOIN pending p ON 1 ORDER BY p.seq`,
  )
    .bind(
      after ?? null,
      stamp,
      since,
      keyHash,
      connection.ref,
      orgId,
      userId,
      after ?? null,
      stamp,
      since,
      limit + 1,
    )
    .all<PageRow>()
  const state = page.results[0]
  if (!state) throw new Error('Reminder connection unavailable.')
  const gap = after === undefined ? input.cursor != null : after < state.pruned_seq
  if (after === undefined || after >= state.tail || !state.active)
    return {
      events: [],
      cursor: after === undefined ? await encode(state.tail) : input.cursor,
      hasMore: false,
      truncated: gap,
      nextPollMs,
    }

  const results = page.results.filter((row) => row.seq !== null)
  const events = await Promise.all(
    results.slice(0, limit).map(async (row) => ({
      name,
      eventId: row.event_id,
      timestamp: row.created_at,
      data: { reminder_id: row.event_id },
      cursor: await encode(row.seq),
    })),
  )
  const hasMore = results.length > limit
  const end = hasMore ? results[limit - 1].seq : state.tail
  const truncated = gap || (state.skipped !== null && state.skipped <= end)
  const cursor = results[events.length - 1]?.seq === end ? events.at(-1)!.cursor : await encode(end)
  return { events, cursor, hasMore, truncated, nextPollMs }
}

export function reminderFeed(env: Env, connection: WakeConnection): ServerExtension {
  return {
    id: 'io.modelcontextprotocol/events',
    setup(ctx) {
      ctx.setRequestHandler('events/list', { params: z.object({}) }, async () => ({
        events: [
          {
            name,
            description: 'Check current progress for a due reminder before requesting private delivery.',
            delivery: ['poll'],
            inputSchema: { type: 'object', properties: {}, additionalProperties: false },
            payloadSchema: {
              type: 'object',
              properties: { reminder_id: { type: 'string', format: 'uuid' } },
              required: ['reminder_id'],
              additionalProperties: false,
            },
          },
        ],
      }))
      ctx.setRequestHandler('events/poll', { params: parameters }, (input) =>
        poll(env, connection, input).catch(() => {
          throw new Error('Reminder feed unavailable. Retry with the same cursor.')
        }),
      )
    },
  }
}
