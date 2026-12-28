import { guide, guideInput } from './guide.js'
import { goalsTools } from './goals/index.js'
import { attendanceTools } from './attendance/index.js'
import { calendarTools } from './calendar/index.js'
import { financeTools } from './finance/index.js'
import { crmTools } from './crm/index.js'
import { salesTools } from './sales/index.js'
import { execute } from './commands.js'
import { z } from 'zod'
import {
  type Actor,
  type Env,
  type Tool,
  AppError,
  assertAdmin,
  digest,
  isEnabled,
  mutate,
} from './shared.js'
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
const ownerOnly = new Set([
  'organizations_create',
  'organizations_update',
  'finance_policy_set',
  'finance_period_set',
])
for (const [key, t] of Object.entries(domain)) {
  if (ownerOnly.has(key)) t.roles = ['owner']
  if (key === 'schedules_workday' || key === 'briefs_reassign') t.roles = ['owner', 'admin', 'lead']
  if (key === 'briefs_resume') t.roles = ['owner', 'admin', 'lead', 'member']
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
  guide_find: tool(
    '',
    'Discover short authorized workflows by English or Vietnamese keyword, e.g. báo giá, payroll, content. Suggestions never execute work.',
    guideInput,
    false,
    async (e, a, p) => guide(a, p, await available(e, a)),
  ),
  features_list: tool(
    '',
    'List feature switches. Missing overrides are enabled.',
    {},
    false,
    async (e, a) => {
      const disabled = await disabledFeatures(e, a)
      return { items: features.map((feature) => ({ feature, enabled: !disabled.has(feature) })) }
    },
  ),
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
    ...tool(
      '',
      'Inspect administrative audit history in this organization. Filter by entity, e.g. feature, to find who changed it.',
      { ...history, entity: z.string().trim().min(1).max(60).optional() },
      false,
      async (e, a, p) => {
        assertAdmin(a)
        return {
          items: (
            await e.DB.prepare(
              'SELECT seq,action,entity,ref,trace_id,created_at,user_id member_ref FROM audit_events WHERE org_id=?1 AND seq>?2 AND (?4 IS NULL OR entity=?4) ORDER BY seq LIMIT ?3',
            )
              .bind(a.orgId, p.after, p.limit, p.entity ?? null)
              .all()
          ).results,
        }
      },
    ),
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
    (t !== domain.briefs_resume || a.scopes.includes('work:write')) &&
    (!(t.scope === 'org:admin' || t.scope === 'events:read') || admin(a)) &&
    (!t.write || a.role !== 'viewer')
  )
}
function dependsOn(name: string, t: Tool) {
  if (t.feature === 'campaigns' || t.feature === 'recognitions' || name === 'tasks_handoff') return 'projects'
  if (t.feature === 'crm') return 'customers'
  if (name === 'projects_start') return 'teams'
  if (name === 'sales_forecast') return 'sales'
  if (t.feature === 'dashboards') return 'reports'
  return ''
}
export async function available(e: Env, a: Actor) {
  const disabled = await disabledFeatures(e, a)
  return Object.entries(catalog).filter(
    ([name, t]) => permitted(t, a) && !disabled.has(t.feature) && !disabled.has(dependsOn(name, t)),
  )
}
export function schema(t: Tool) {
  return t.write ? t.input.safeExtend({ idempotency_key: z.string().min(1).max(160).optional() }) : t.input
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
export async function invoke(
  env: Env,
  a: Actor,
  name: string,
  body: unknown,
  key?: string,
  dry: boolean | 'receipt' = false,
) {
  const t = Object.hasOwn(catalog, name) ? catalog[name] : null
  const lang = (en: string, vi: string) => (a.locale === 'vi' ? vi : en)
  if (!t)
    throw new AppError(
      'NOT_FOUND',
      lang('Unknown tool. Refresh the catalog.', 'Chưa có công cụ này. Hãy tải lại danh mục.'),
      404,
    )
  if (!permitted(t, a))
    throw new AppError(
      'FORBIDDEN',
      lang(
        'Check your role or reconnect with the required scope.',
        'Kiểm tra vai trò và quyền đã cấp cho kết nối của bạn.',
      ),
      403,
    )
  // Older list operations represent a paused parent as an empty list.
  // An action queue must distinguish a paused source from a cleared backlog.
  const parentRequired = [
    'projects_start',
    'tasks_handoff',
    'briefs_queue',
    'account_followups',
    'recognitions_summary',
    'reports_dashboard',
  ]
  const dependency = parentRequired.includes(name)
    ? dependsOn(name, t)
    : ''
  if (
    (t.feature && !(await isEnabled(env, a.orgId, t.feature))) ||
    (dependency && !(await isEnabled(env, a.orgId, dependency)))
  )
    throw new AppError('FEATURE_DISABLED', lang('This feature is paused.', 'Tính năng đang tạm dừng.'), 403)
  const parsed = schema(t).safeParse(body)
  if (!parsed.success)
    throw new AppError(
      'INVALID_INPUT',
      lang('Check the request fields.', 'Kiểm tra các thông tin đã nhập.'),
      400,
      parsed.error.issues.map((i) => ({ field: i.path.join('.'), code: i.code, message: i.message })),
    )
  const { idempotency_key, ...input } = parsed.data
  if (dry === true) return { valid: true, executed: false }
  return execute(env, a, name, t, input, key ?? idempotency_key, dry === 'receipt')
}
// What to do after each refusal, so an agent never guesses, repeats a write blindly or tries another person's access.
const recovery: Record<string, string> = {
  SIGN_IN_REQUIRED: 'Complete OAuth as the person making the request, then retry.',
  FORBIDDEN: 'Call whoami to see the current role and scopes. Tell the person who can help. Do not retry through another account.',
  // FORBIDDEN that names a field: the requester may act, but the colleague they chose may not.
  PERSON_REFUSED:
    'The person named in the message cannot work in this project yet. Ask whether to choose someone else, or let an owner or admin add them with teams_set_member (a viewer needs another role from members_set_role), then retry.',
  FEATURE_DISABLED: 'An administrator paused this feature. Say so and do not retry. features_list shows what is available.',
  NOT_FOUND: 'For an unknown tool, refresh the tool list. Otherwise find the record again by name with a read tool. It may be archived or outside this person’s access.',
  AMBIGUOUS_MATCH: 'Ask the person to choose using the names in details, then retry with that reference.',
  INVALID_INPUT: 'Correct the fields named in the message or in details against the tool’s input schema, then retry.',
  INVALID_CURSOR: 'Start again from the first page without a cursor.',
  VERSION_CONFLICT:
    'This call changed nothing, but an earlier attempt may have. Read the message first. When it names a rule, such as a closed month or a number already in use, find the existing record or settle the rule with the person. Otherwise read the record again, stop if the change is already there, keep the person’s edits, ask if both changed the same field, then retry with the new expected_version and a new idempotency_key.',
  STALE_PREVIEW: 'Nothing was applied. Request a fresh preview and confirm it with the person.',
  IDEMPOTENCY_CONFLICT:
    'An earlier request with this key was already recorded. Read that record first. Use a new key only if the person wants an additional change.',
  HANDOFF_REQUIRED: 'Reassign the person’s open work and customers with members_reassign first.',
  OWNER_REQUIRED: 'Only the organization owner can approve this amount. Tell the person who to ask. Do not split the amount to get past the limit.',
  PERIOD_LOCKED: 'The approved pay run protects this shift. Ask the person before reopening it with payroll_update.',
  SHIFT_OVERLAP: 'Read attendance_list for that day and ask which shift is right. Correct the existing shift instead of adding another.',
  STALE_DRAFT: 'Draft the pay again with payroll_draft, show the new amount, then ask for approval.',
  DUPLICATE_SOURCE: 'This update is already saved. Read the task, or recognitions_summary for a recognition, to confirm and do not send it again.',
  DUPLICATE_ROW: 'Remove the repeated row from the file, then request a fresh preview.',
  SOURCE_CONFLICT: 'This row was imported before with other values. Update the existing record instead of importing it again.',
  ALREADY_LINKED: 'The link already exists. Nothing else is needed.',
  ALREADY_EXISTS: 'Use the existing member or invitation from members_find or members_invites.',
  CUSTOMER_IN_USE: 'This customer has sales or supplier history and must stay. Tell the person and do not archive it. If it is a duplicate, review with them whether the other record can go instead.',
  DEPENDENCY_CYCLE: 'Read both tasks and ask which one must finish first.',
  TEAM_ARCHIVED: 'Ask the person, restore the team with teams_restore, then retry.',
  REVIEW_REQUIRED: 'Give the person the review_url from details in private. Only they can approve in the browser.',
  CONNECT_REQUIRED: 'Use reminders_connect from the person’s own verified private chat and let them confirm. Use email only if the person asks for it.',
  BUSY: 'Read calendar_list for that day and offer free times. Do not move the other meeting without asking.',
  SCHEDULE_INACTIVE: 'Offer to start their reminders with schedules_set, then retry once they agree.',
  DESTINATION_UNAVAILABLE: 'Read delivery_targets_list and help the person reconnect a private channel. Do not switch to email.',
  UNLINK_PENDING: 'Delivery has stopped here. Call reminders_unlink again to finish in Dewee.',
  GROUP_NOT_CONFIGURED: 'Read group_reminders_list. An operator must add the verified group to the deployment before an admin can approve it. Do not retry.',
  REMINDER_NOT_CONFIGURED: 'An administrator must finish the reminder setup. Say so and do not retry.',
  REMINDER_GATEWAY_REFUSED: 'Read schedules_list and delivery_targets_list first. Do not send or connect again until the state is clear.',
  REMINDER_GATEWAY_UNREACHABLE: 'Read schedules_list and delivery_targets_list first. Do not send or connect again until the state is clear.',
  REMINDER_INVALID_RESPONSE: 'Read schedules_list and delivery_targets_list first. Do not send or connect again until the state is clear.',
  EMAIL_UNAVAILABLE: 'An administrator must finish the email setup. Say so and do not retry.',
  EMAIL_UNDELIVERABLE: 'Check the address with the person before trying another one.',
  TOTAL_TOO_LARGE: 'Narrow the period or the filters, then read again.',
  WORKSPACE_CHANGED: 'Another organization is open now. Reload, call whoami and confirm the organization before continuing.',
  MISSING_CONSENT: 'Ask the person to choose their organization and approve access in their own browser.',
  AUTH_UNAVAILABLE: 'Sign-in is not configured. Tell an administrator and do not retry.',
  DELIVERY_UNKNOWN: 'Do not send again. Ask the recipient or check the delivery record first.',
  INTERNAL_ERROR:
    'Read the record before retrying a write, then reuse the same idempotency_key. Share trace_id privately with support if it repeats.',
}
export const failure = ({ code, message, details }: AppError) => ({
  code,
  message,
  details,
  ...(code === 'FORBIDDEN' && Array.isArray(details) && details[0]?.field
    ? { next_step: recovery.PERSON_REFUSED }
    : nextStep(code)),
})
// Every more specific input refusal is corrected the same way.
function nextStep(code: string) {
  const step = recovery[code] ?? (code.startsWith('INVALID_') ? recovery.INVALID_INPUT : undefined)
  return step ? { next_step: step } : {}
}
export function problem(err: unknown) {
  return err instanceof AppError
    ? err
    : new AppError('INTERNAL_ERROR', 'The action could not be completed. Check the trace.', 500)
}
