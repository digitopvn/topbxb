import { goalsTools } from './goals/index.js'
import { attendanceTools } from './attendance/index.js'
import { calendarTools } from './calendar/index.js'
import { financeTools } from './finance/index.js'
import { crmTools } from './crm/index.js'
import { salesTools } from './sales/index.js'
import { execute } from './commands.js'
import { z } from 'zod'
import { type Actor, type Env, type Tool, AppError, assertAdmin, digest, isEnabled, mutate } from './shared.js'
import { workTools } from './work/index.js'
import { connectionTools } from './auth/index.js'
import { automationTools } from './automation/index.js'
import { organizationTools } from './organizations.js'
import { tool } from './work/core.js'
import { admin } from './work/access.js'

const domain: Record<string, Tool> = {
  ...organizationTools,
  ...goalsTools,
  ...attendanceTools,
  ...calendarTools,
  ...financeTools,
  ...crmTools,
  ...salesTools,
  ...workTools,
  ...automationTools,
  ...connectionTools,
}
for (const [key, t] of Object.entries(domain)) {
  if (key.startsWith('access_')) t.scope = 'org:admin'
  if (key.startsWith('relations_')) t.feature = 'relations'
}
const features = Array.from(
  new Set(
    Object.values(domain)
      .map((t) => t.feature)
      .filter(Boolean),
  ),
).sort()
const history = {
  after: z.number().int().nonnegative().default(0),
  limit: z.number().int().min(1).max(100).default(50),
}
const catalog: Record<string, Tool> = {
  ...domain,
  features_list: tool('', 'List feature switches. Missing overrides are enabled.', {}, false, async (e, a) => {
    const disabled = await disabledFeatures(e, a)
    return { items: features.map((feature) => ({ feature, enabled: !disabled.has(feature) })) }
  }),
  features_set: {
    ...tool(
      '',
      'Enable or pause a feature in this organization.',
      { feature: z.enum(features), enabled: z.boolean() },
      true,
      async (e, a, p) => {
        assertAdmin(a)
        await mutate(
          e,
          a,
          [
            e.DB.prepare(
              'INSERT INTO feature_overrides VALUES(?,?,?) ON CONFLICT(org_id,feature) DO UPDATE SET enabled=excluded.enabled',
            ).bind(a.orgId, p.feature, +p.enabled),
          ],
          'feature',
          p.feature,
          p.enabled ? 'features_enable' : 'features_disable',
        )
        return p
      },
    ),
    scope: 'org:admin',
  },
  activity_list: {
    ...tool('', 'Inspect administrative audit history in this organization.', history, false, async (e, a, p) => {
      assertAdmin(a)
      return {
        items: (
          await e.DB.prepare(
            'SELECT seq,action,entity,ref,trace_id,created_at,user_id member_ref FROM audit_events WHERE org_id=? AND seq>? ORDER BY seq LIMIT ?',
          )
            .bind(a.orgId, p.after, p.limit)
            .all()
        ).results,
      }
    }),
    scope: 'org:admin',
  },
  events_poll: {
    ...tool(
      '',
      'Read event names after a saved sequence number. Admin only. Re-read authorized data to refresh a view.',
      history,
      false,
      async (e, a, p) => {
        assertAdmin(a)
        const { results } = await e.DB.prepare(
          'SELECT seq,event,created_at FROM outbox WHERE org_id=? AND seq>? ORDER BY seq LIMIT ?',
        )
          .bind(a.orgId, p.after, p.limit)
          .all<{ seq: number }>()
        return { items: results, next: results.at(-1)?.seq ?? p.after }
      },
    ),
    scope: 'events:read',
  },
}
async function disabledFeatures(e: Env, a: Actor) {
  const { results } = await e.DB.prepare('SELECT feature FROM feature_overrides WHERE org_id=? AND enabled=0')
    .bind(a.orgId)
    .all<{ feature: string }>()
  return new Set(results.map((r) => r.feature))
}
function permitted(t: Tool, a: Actor) {
  return (
    (!t.roles || t.roles.includes(a.role)) &&
    a.scopes.includes(t.scope) &&
    (!(t.scope === 'org:admin' || t.scope === 'events:read') || admin(a)) &&
    (!t.write || a.role !== 'viewer')
  )
}
export async function available(e: Env, a: Actor) {
  const disabled = await disabledFeatures(e, a)
  return Object.entries(catalog).filter(([, t]) => permitted(t, a) && !disabled.has(t.feature))
}
export function schema(t: Tool) {
  return t.write ? t.input.extend({ idempotency_key: z.string().min(1).max(160).optional() }) : t.input
}
export function definition([name, t]: [string, Tool]) {
  return {
    name,
    description: t.description,
    scope: t.scope,
    feature: t.feature,
    write: !!t.write,
    inputSchema: z.toJSONSchema(schema(t), { io: 'input' }),
  }
}
export async function invoke(env: Env, a: Actor, name: string, body: unknown, key?: string, dry = false) {
  const t = Object.hasOwn(catalog, name) ? catalog[name] : null
  if (!t) throw new AppError('NOT_FOUND', 'Unknown tool. Refresh the catalog.', 404)
  if (!permitted(t, a))
    throw new AppError('FORBIDDEN', 'Check your role or reconnect with the required scope.', 403)
  if (t.feature && !(await isEnabled(env, a.orgId, t.feature)))
    throw new AppError('FEATURE_DISABLED', 'This feature is paused.', 403)
  const parsed = schema(t).safeParse(body)
  if (!parsed.success)
    throw new AppError(
      'INVALID_INPUT',
      'Check the request fields.',
      400,
      parsed.error.issues.map((i) => ({ field: i.path.join('.'), code: i.code, message: i.message })),
    )
  const { idempotency_key, ...input } = parsed.data
  if (dry) return { valid: true, executed: false }
  return execute(env, a, name, t, input, key ?? idempotency_key)
}
export function problem(err: unknown) {
  return err instanceof AppError
    ? err
    : new AppError('INTERNAL_ERROR', 'The action could not be completed. Check the trace.', 500)
}
