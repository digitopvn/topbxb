import type { ServerExtension } from '@modelcontextprotocol/server'
import { z } from 'zod'
import { type Env, type Actor, digest } from './shared.js'
import { admin } from './work/access.js'

const name = 'organization.changed'
const parameters = z.object({
  name: z.literal(name),
  arguments: z.strictObject({}).optional(),
  cursor: z.string().max(120).nullish(),
  maxAgeMs: z.number().int().nonnegative().optional(),
  maxEvents: z.number().int().positive().optional(),
})
export function eventExtensions(env: Env, a: Actor): ServerExtension[] {
  if (!admin(a) || !a.scopes.includes('events:read')) return []
  return [
    {
      id: 'io.modelcontextprotocol/events',
      setup(ctx) {
        ctx.setRequestHandler('events/list', { params: z.object({}) }, async () => ({
          events: [
            {
              name,
              description: 'The organization recorded a change. Read the affected data with your own permissions.',
              delivery: ['poll'],
              inputSchema: { type: 'object', properties: {}, additionalProperties: false },
              payloadSchema: { type: 'object', properties: { action: { type: 'string' } }, required: ['action'] },
            },
          ],
        }))
        ctx.setRequestHandler('events/poll', { params: parameters }, async (input) => {
          const { orgId } = a
          const last =
            (await env.DB.prepare('SELECT COALESCE(MAX(seq),0) n FROM outbox WHERE org_id=?')
              .bind(orgId)
              .first<number>('n')) ?? 0
          const stream = (await digest('organization.changed/' + orgId)).slice(0, 24)
          const encode = (seq: number) => stream + '.' + seq
          const start = Number(input.cursor?.split('.')[1])
          const valid =
            Number.isSafeInteger(start) && start >= 0 && start <= last && input.cursor === encode(start)
          let truncated = input.cursor != null && !valid
          let after = valid ? start : last
          if (valid && input.maxAgeMs != null) {
            const since = new Date(Date.now() - Math.min(input.maxAgeMs, Date.now())).toISOString()
            const expired = await env.DB.prepare(
              'SELECT MAX(seq) n FROM outbox WHERE org_id=? AND seq>? AND seq<=? AND created_at<?',
            )
              .bind(orgId, after, last, since)
              .first<number>('n')
            if (expired) {
              after = expired
              truncated = true
            }
          }
          const limit = Math.min(input.maxEvents ?? 50, 100)
          const { results } = await env.DB.prepare(
            'SELECT seq,event,created_at FROM outbox WHERE org_id=? AND seq>? AND seq<=? ORDER BY seq LIMIT ?',
          )
            .bind(orgId, after, last, limit + 1)
            .all<{ seq: number; event: string; created_at: string }>()
          const events = results
            .slice(0, limit)
            .map((row) => ({
              name,
              eventId: encode(row.seq),
              timestamp: row.created_at,
              data: { action: row.event },
              cursor: encode(row.seq),
            }))
          return {
            events,
            cursor: events.at(-1)?.cursor ?? encode(after),
            hasMore: results.length > limit,
            truncated,
            nextPollMs: 30000,
          }
        })
      },
    },
  ]
}
