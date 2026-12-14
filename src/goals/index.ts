import { z } from 'zod'
import { AppError, isEnabled, mutate, type Actor, type Env, type Tool } from '../shared.js'
import { local, missing, denied, type Row } from '../work/access.js'
import { tool, invalid, note, ref, paginate, version } from '../work/core.js'
import { canManage, employee, period, windowFor, query, reportInput } from '../attendance/core.js'
import { taskRows } from '../work/reports.js'
const metric = z.number().min(0).max(1e12)
const goal = { goal_ref: ref, period: period.optional(), member_ref: ref.optional() }
async function find(e: Env, a: Actor, p: z.infer<z.ZodObject<typeof goal>>) {
  const person = await employee(e, a, p.member_ref)
  const id = await query(
    e,
    a,
    `SELECT g.*,g.id ref FROM goals g JOIN principal USING(org_id)
 WHERE (id=? OR (name=? AND period=? AND member_id=?)) AND (? OR member_id=?) ORDER BY id=? DESC LIMIT 1`,
    p.goal_ref,
    p.goal_ref,
    windowFor(p.period).period,
    person,
    +canManage(a),
    a.userId,
    p.goal_ref,
  ).first<Row>()
  if (!id) missing(a)
  return id
}
async function measure(e: Env, a: Actor, p: Row, decision?: 'approve' | 'reject') {
  const r = await find(e, a, p as any)
  if (decision && !canManage(a)) denied(a)
  if (!decision && r.member_id !== a.userId) denied(a)
  if (r.version !== p.expected_version)
    throw new AppError('VERSION_CONFLICT', local(a, 'Refresh the goal.', 'Tải lại mục tiêu.'), 409)
  if (r.source !== 'manual' || (decision ? r.pending == null : r.pending != null))
    invalid(a, 'Check the source and any pending measurement.', 'Kiểm tra nguồn đo và số liệu đang chờ duyệt.')
  const approved = decision === 'approve' ? r.pending : r.approved
  const value = decision ? r.pending : p.value,
    version = r.version + 1
  await mutate(
    e,
    a,
    [
      query(
        e,
        a,
        `UPDATE goals SET approved=?,pending=?,version=?,updated_at=?
 WHERE org_id IN (SELECT org_id FROM principal) AND id=? AND version=? AND EXISTS(
 SELECT 1 FROM memberships m WHERE m.org_id=goals.org_id AND m.user_id=goals.member_id AND active=1)`,
        approved,
        decision ? null : value,
        version,
        new Date().toISOString(),
        r.ref,
        r.version,
      ),
      e.DB.prepare(
        'INSERT INTO goal_history(org_id,goal_id,version,actor_id,action,value,reason) VALUES(?,?,?,?,?,?,?)',
      ).bind(a.orgId, r.ref, version, a.userId, decision ?? 'submit', value, p.reason),
    ],
    'goal',
    r.ref,
    decision ? 'goals_' + decision : 'goals_checkin',
  )
  return { ref: r.ref, version, approved, status: decision ?? 'pending' }
}
export const goalsTools: Record<string, Tool> = {
  goals_create: tool(
    'goals',
    'Set a monthly objective, key result or KPI. Manual values require approval. tasks_due counts visible completed tasks due in that Vietnam month. An administrator may assign another person.',
    {
      name: ref,
      kind: z.enum(['kpi', 'objective', 'key_result']).default('kpi'),
      target: metric.positive(),
      unit: ref,
      source: z.enum(['manual', 'tasks_due']).default('manual'),
      period: period.optional(),
      member_ref: ref.optional(),
      objective_ref: ref.optional(),
      cadence: z.enum(['weekly', 'monthly']).default('weekly'),
    },
    true,
    async (e, a, p) => {
      const person = await employee(e, a, p.member_ref),
        month = windowFor(p.period).period
      if ((p.kind === 'key_result') !== !!p.objective_ref)
        invalid(a, 'Select an objective for a key result.', 'Chọn mục tiêu cho kết quả then chốt.')
      const parent = p.objective_ref ? await find(e, a, { ...p, goal_ref: p.objective_ref }) : null
      if (parent && (parent.member_id !== person || parent.period !== month || parent.kind !== 'objective'))
        missing(a)
      if (p.source === 'tasks_due' && (!Number.isInteger(p.target) || !(await isEnabled(e, a.orgId, 'tasks'))))
        invalid(a, 'Choose an integer and enable tasks.', 'Chọn số nguyên và bật Công việc.')
      const id = crypto.randomUUID()
      await mutate(
        e,
        a,
        [
          query(
            e,
            a,
            `INSERT INTO goals(org_id,id,member_id,period,name,kind,parent_id,target,unit,cadence,source)
 SELECT org_id,?,user_id,?,?,?,?,?,?,?,? FROM memberships WHERE org_id IN (SELECT org_id FROM principal) AND user_id=? AND active=1 AND role<>'viewer'`,
            id,
            month,
            p.name,
            p.kind,
            parent?.id ?? null,
            p.target,
            p.unit,
            p.cadence,
            p.source,
            person,
          ),
        ],
        'goal',
        id,
        'goals_create',
      )
      return { ref: id, name: p.name, version: 1, period: month }
    },
  ),
  goals_list: tool(
    'goals',
    'List your goals and approved progress. Administrators can select a member or all_members. Automatic metrics reflect the caller’s live task access.',
    reportInput,
    false,
    async (e, a, p) => {
      const person = await employee(e, a, p.member_ref, p.all_members),
        month = windowFor(p.period).period
      const { results } = await query(
        e,
        a,
        `SELECT g.id ref,g.name,g.period,g.kind,g.parent_id objective_ref,h.name objective,g.member_id member_ref,u.name member,
 g.member_id=? mine,g.target,g.unit,g.source,g.cadence,g.version,g.approved,g.pending,g.updated_at FROM goals g JOIN principal USING(org_id)
 JOIN users u ON g.member_id=u.id LEFT JOIN goals h ON h.org_id=g.org_id AND h.id=g.parent_id
 WHERE g.period=? AND (? IS NULL OR g.member_id=?) ORDER BY u.name,coalesce(h.name,g.name),g.parent_id IS NOT NULL,g.name,g.id`,
        a.userId,
        month,
        person,
        person,
      ).all<Row & { ref: string }>()
      const slice = paginate(results, p)
      const automatic =
        slice.items.some((r) => r.source === 'tasks_due') &&
        (await isEnabled(e, a.orgId, 'tasks')) &&
        (await isEnabled(e, a.orgId, 'projects'))
      const tasks = automatic
        ? (await taskRows(e, a)).filter(
            (r) =>
              r.status === 'done' &&
              (
                r.due_date ??
                (r.due_at ? new Date(r.due_at).toLocaleDateString('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }) : '')
              ).startsWith(month),
          )
        : []
      return {
        ...slice,
        period: month,
        items: slice.items.map((r: Row) => {
          const count =
            r.source === 'tasks_due'
              ? automatic
                ? tasks.filter((x) => x.assignee_ref === r.member_ref).length
                : null
              : r.approved
          return { ...r, value: count, percent: count == null ? null : Math.round((100 * count) / r.target) }
        }),
      }
    },
  ),
  goals_checkin: tool(
    'goals',
    'Submit an absolute measurement with evidence for approval. The previous approved value stays visible.',
    { ...goal, ...version, value: metric, reason: note },
    true,
    (e, a, p) => measure(e, a, p),
  ),
  goals_decide: {
    ...tool(
      'goals',
      'Approve or reject one pending measurement with a reason.',
      { ...goal, ...version, action: z.enum(['approve', 'reject']), reason: note },
      true,
      (e, a, p) => measure(e, a, p, p.action),
    ),
    scope: 'org:admin',
  },
  goals_history: tool(
    'goals',
    'Read the last 100 measurements and decisions for one allowed goal.',
    goal,
    false,
    async (e, a, p) => {
      const r = await find(e, a, p)
      const { results } = await query(
        e,
        a,
        `SELECT h.version,h.action,h.value,h.reason,h.happened_at,u.name actor FROM goal_history h JOIN principal USING(org_id) JOIN users u ON h.actor_id=u.id WHERE h.goal_id=? AND (? OR ?=?) ORDER BY h.version DESC LIMIT 100`,
        r.ref,
        +canManage(a),
        r.member_id,
        a.userId,
      ).all()
      return { name: r.name, target: r.target, unit: r.unit, source: r.source, items: results }
    },
  ),
}
