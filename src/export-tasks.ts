import { declaresDownload } from './automation/downloads.js'
import {
  CLIENT_CAPABILITIES_META_KEY,
  PROTOCOL_VERSION_META_KEY,
  type ServerExtension,
  ProtocolError,
  ProtocolErrorCode,
} from '@modelcontextprotocol/server'
import { z } from 'zod'
import { activeExportGrant } from './commit-policy.js'
import { admin } from './work/access.js'
import { type Actor, type Env, digest, mutate, isEnabled } from './shared.js'
import { automationTools } from './automation/index.js'
import { csvEnabled } from './automation/csv.js'
import { schema, invoke } from './catalog.js'

const extension = 'io.modelcontextprotocol/tasks'
const ttlMs = 3600000
const byId = z.object({ taskId: z.uuid() })
type Row = {
  id: string
  org_id: string
  user_id: string
  kind: string
  row_offset: number
  grant_id: string
  grant_kind: 'api' | 'oauth'
  state: string
  created_at: string
  updated_at: string
  expires_at: string
  result: string | null
}
function invalid(): never {
  throw new ProtocolError(ProtocolErrorCode.InvalidParams, 'Check the export request or current connection.')
}
function handle(r: Row) {
  return {
    taskId: r.id,
    status: r.state === 'running' ? 'working' : r.state,
    createdAt: r.created_at,
    lastUpdatedAt: r.updated_at,
    ttlMs,
    pollIntervalMs: 10000,
  }
}

export function exportExtensions(env: Env, a: Actor): ServerExtension[] {
  const grant = a.apiKeyId ?? a.consentId
  if (!grant || !a.scopes.includes('org:admin') || !admin(a)) return []
  const db = env.DB
  const load = async (id: string) => {
    const row = await db
      .prepare('SELECT * FROM export_tasks WHERE id=? AND org_id=? AND user_id=? AND grant_id=? AND expires_at>?')
      .bind(id, a.orgId, a.userId, grant, new Date().toISOString())
      .first<Row>()
    if (!row || !(await isEnabled(env, a.orgId, 'exports')) || !(await csvEnabled(env, a, row.kind))) invalid()
    return row
  }
  return [
    {
      id: extension,
      setup(ctx) {
        ctx.use('tools/call', async (request, context, next) => {
          const params = request.params
          const negotiated = z
            .object({
              [PROTOCOL_VERSION_META_KEY]: z.literal('2026-07-28'),
              [CLIENT_CAPABILITIES_META_KEY]: z.object({
                extensions: z.object({ [extension]: z.looseObject({}) }),
              }),
            })
            .safeParse(context.mcpReq.envelope)
          // A queued result carries no download target, so a client that receives files gets the direct call.
          if (params?.name !== 'exports_create' || !negotiated.success || declaresDownload(context.mcpReq.envelope))
            return next(request, context)
          const input = schema(automationTools.exports_create).safeParse(params.arguments)
          if (!input.success) return next(request, context)
          const {
            kind,
            offset,
            idempotency_key: key,
          } = input.data as { kind: string; offset: number; idempotency_key?: string }
          if (!(await isEnabled(env, a.orgId, 'exports')) || !(await csvEnabled(env, a, kind))) invalid()
          const hash = key ? await digest(key) : null
          const prior = hash
            ? await db
                .prepare(
                  'SELECT id,kind,row_offset FROM export_tasks WHERE org_id=? AND user_id=? AND grant_id=? AND request_key=?',
                )
                .bind(a.orgId, a.userId, grant, hash)
                .first<Row>()
            : null
          if (prior && (prior.kind !== kind || prior.row_offset !== offset)) invalid()
          const id = prior?.id ?? crypto.randomUUID()
          const now = new Date().toISOString()
          if (!prior)
            await mutate(
              env,
              { ...a, feature: 'exports' },
              [
                db
                  .prepare(
                    `INSERT INTO export_tasks(id,org_id,user_id,grant_id,grant_kind,kind,row_offset,state,created_at,updated_at,expires_at,request_key)
    VALUES(?,?,?,?,?,?,?,'working',?,?,?,?)`,
                  )
                  .bind(
                    id,
                    a.orgId,
                    a.userId,
                    grant,
                    a.apiKeyId ? 'api' : 'oauth',
                    kind,
                    offset,
                    now,
                    now,
                    new Date(Date.now() + ttlMs).toISOString(),
                    hash,
                  ),
              ],
              'export_task',
              id,
              'export_queued',
            )
          return { resultType: 'task', ...handle(await load(id)) }
        })
        ctx.setRequestHandler('tasks/get', { params: byId }, async ({ taskId }) => {
          const row = await load(taskId)
          const task = handle(row)
          if (row.result) return { ...task, result: JSON.parse(row.result) }
          if (task.status === 'failed')
            return { ...task, error: { code: -32603, message: 'Refresh permissions and start a new export.' } }
          return task
        })
        ctx.setRequestHandler('tasks/cancel', { params: byId }, async ({ taskId }) => {
          const row = await load(taskId)
          if (row.state === 'working')
            await db
              .prepare(
                "UPDATE export_tasks SET state='cancelled',updated_at=? WHERE id=? AND org_id=? AND user_id=? AND state='working'",
              )
              .bind(new Date().toISOString(), taskId, a.orgId, a.userId)
              .run()
          return {}
        })
      },
    },
  ]
}

export async function runExports(env: Env) {
  const db = env.DB
  const now = new Date().toISOString()
  await db
    .prepare("UPDATE export_tasks SET state='failed',updated_at=? WHERE state='running' AND updated_at<?")
    .bind(now, new Date(Date.now() - 300000).toISOString())
    .run()
  await db.prepare('DELETE FROM export_tasks WHERE expires_at<=?').bind(now).run()
  const rows = await db
    .prepare(
      `SELECT * FROM export_tasks job WHERE job.state='working'
       AND (job.grant_kind='api' OR ${activeExportGrant('queue')})
       ORDER BY job.created_at LIMIT 4`,
    )
    .bind(env.PUBLIC_URL + '/mcp')
    .all<Row>()
  for (const r of rows.results) {
    const claim = await db
      .prepare("UPDATE export_tasks SET state='running',updated_at=? WHERE id=? AND state='working'")
      .bind(now, r.id)
      .run()
    if (!claim.meta.changes) continue
    let result: string | null = null
    try {
      const actor = await db
        .prepare(
          "SELECT m.org_id orgId,m.user_id userId,m.role,u.email,u.locale FROM memberships m JOIN users u ON u.id=m.user_id WHERE m.org_id=? AND m.user_id=? AND m.active=1 AND m.role IN ('owner','admin')",
        )
        .bind(r.org_id, r.user_id)
        .first<Actor>()
      if (!actor) invalid()
      const grant = r.grant_kind === 'api' ? { apiKeyId: r.grant_id } : { consentId: r.grant_id }
      const data = await invoke(
        env,
        { ...actor, ...grant, traceId: r.id, scopes: ['org:admin'] },
        'exports_create',
        { kind: r.kind, offset: r.row_offset },
        r.id,
      )
      result = JSON.stringify({
        resultType: 'complete',
        structuredContent: data,
        content: [{ type: 'text', text: JSON.stringify(data) }],
      })
    } catch {
      console.warn(JSON.stringify({ event: 'export_failed', trace: r.id }))
    }
    await db
      .prepare('UPDATE export_tasks SET state=?,result=?,updated_at=? WHERE id=? AND org_id=?')
      .bind(result ? 'completed' : 'failed', result, new Date().toISOString(), r.id, r.org_id)
      .run()
  }
}
