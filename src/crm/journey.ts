import { z } from 'zod'
import { AppError, mutate, type Actor, type Env } from '../shared.js'
import { denied, getVisibleEntity, local, member, visibility, type Row } from '../work/access.js'
import { create, invalid, note, patch, ref, tool, version } from '../work/core.js'

export const stage = z.enum(['new', 'contacted', 'qualified', 'customer', 'retained', 'lost'])
export const scalar = z.union([z.string().trim().min(1).max(500), z.number().finite()])
const follow = { next_step: note.nullish(), next_on: z.iso.date().nullish(), source: ref.optional() }
export async function definitions(e: Env, a: Actor) {
  const { results } = await e.DB.prepare('SELECT name,kind,choices FROM crm_fields WHERE org_id=? ORDER BY name')
    .bind(a.orgId)
    .all<Row>()
  return results.map((r) => ({
    name: r.name as string,
    kind: r.kind as string,
    choices: JSON.parse(r.choices) as string[],
  }))
}
export async function validateFields(e: Env, a: Actor, fields: Row) {
  const defs = await definitions(e, a)
  for (const [k, v] of Object.entries(fields)) {
    const f = defs.find((d) => d.name === k)
    if (
      !f ||
      (v !== null &&
        (f.kind === 'choice'
          ? !f.choices.includes(v)
          : f.kind === 'date'
            ? !z.iso.date().safeParse(v).success
            : typeof v !== (f.kind === 'number' ? 'number' : 'string')))
    )
      throw new AppError(
        'INVALID_FIELD',
        local(a, 'Check field type and choices.', 'Kiểm tra kiểu dữ liệu và lựa chọn.'),
        400,
        { field: k, expected: f },
      )
  }
}
const history = (e: Env, a: Actor, id: string, status: string, reason?: string) =>
  e.DB.prepare('INSERT INTO crm_history(org_id,customer_id,user_id,stage,reason) VALUES(?,?,?,?,?)').bind(
    a.orgId,
    id,
    a.userId,
    status,
    reason ?? null,
  )
const managers = ['owner', 'admin', 'lead'] as const
export const journeyTools = {
  leads_create: {
    roles: managers,
    ...tool(
      'crm',
      'Capture a prospect once. Check customers_find first. Use crm_update to convert the same record.',
      {
        name: ref,
        email: z.string().email().max(320).optional(),
        phone: z
          .string()
          .trim()
          .regex(/^[+\d(][\d() .-]{4,39}$/)
          .optional(),
        owner_ref: ref.default('me'),
        ...follow,
      },
      true,
      async (e, a, p) => {
        const owner = await member(e, a, p.owner_ref)
        if (owner.role === 'viewer' || (a.role === 'lead' && owner.id !== a.userId)) denied(a)
        const id = crypto.randomUUID()
        const c = create(
          e,
          a,
          'customer',
          {
            id,
            name: p.name,
            email: p.email?.toLowerCase() ?? null,
            phone: p.phone ?? null,
            owner_id: owner.id,
            next_step: p.next_step ?? null,
          },
          {
            sql: "NOT EXISTS(SELECT 1 FROM feature_overrides WHERE org_id=? AND feature='customers' AND enabled=0) AND EXISTS(SELECT 1 FROM memberships WHERE org_id=? AND user_id=? AND active=1 AND role<>'viewer')",
            params: [a.orgId, a.orgId, owner.id],
          },
        )
        await mutate(
          e,
          a,
          [
            c,
            e.DB.prepare(
              "INSERT INTO crm_profiles(org_id,customer_id,stage,source,next_on) VALUES(?,?,'new',?,?)",
            ).bind(a.orgId, id, p.source ?? 'direct', p.next_on ?? null),
            history(e, a, id, 'new'),
          ],
          'customer',
          id,
          'leads_create',
        )
        return {
          ref: id,
          version: 1,
          name: p.name,
          stage: 'new',
          summary: local(a, 'Added prospect “' + p.name + '”.', 'Đã thêm khách tiềm năng “' + p.name + '”.'),
        }
      },
    ),
  },
  crm_update: {
    roles: managers,
    ...tool(
      'crm',
      'Move a customer through the lifecycle, set next action or patch custom fields by name. Null clears a field. Give a reason for a loss.',
      {
        customer_ref: ref,
        ...version,
        stage: stage.optional(),
        reason: note.optional(),
        ...follow,
        fields: z.record(z.string().max(60), scalar.nullable()).optional(),
      },
      true,
      async (e, a, p) => {
        const c = await getVisibleEntity(e, a, 'customer', p.customer_ref, true)
        const prev = await e.DB.prepare('SELECT * FROM crm_profiles WHERE org_id=? AND customer_id=?')
          .bind(a.orgId, c.id)
          .first<Row>()
        const before = prev?.stage ?? 'customer',
          next = p.stage ?? before
        if (next === 'lost' && before !== next && !p.reason)
          invalid(a, 'Provide a reason for the loss.', 'Nhập lý do mất cơ hội.')
        if (p.fields) await validateFields(e, a, p.fields)
        const values = new Map(Object.entries(JSON.parse(prev?.extras ?? '{}')))
        for (const [k, v] of Object.entries(p.fields ?? {})) v === null ? values.delete(k) : values.set(k, v)
        if (
          p.stage === undefined &&
          !p.fields &&
          p.next_on === undefined &&
          p.next_step === undefined &&
          !p.source &&
          !p.reason
        )
          invalid(a, 'Choose an update.', 'Chọn nội dung cần sửa.')
        const batch = [
          patch(e, a, 'customer', c.id, p.expected_version, { next_step: p.next_step }),
          e.DB.prepare(
            `INSERT INTO crm_profiles(org_id,customer_id,stage,source,extras,next_on) VALUES(?,?,?,?,?,?)
 ON CONFLICT(org_id,customer_id) DO UPDATE SET stage=excluded.stage,source=excluded.source,extras=excluded.extras,next_on=excluded.next_on`,
          ).bind(
            a.orgId,
            c.id,
            next,
            p.source ?? prev?.source ?? 'direct',
            JSON.stringify(Object.fromEntries(values)),
            p.next_on === undefined ? (prev?.next_on ?? null) : p.next_on,
          ),
        ]
        if (next !== before || p.reason) batch.push(history(e, a, c.id, next, p.reason))
        await mutate(e, a, batch, 'customer', c.id, 'crm_update')
        return { ref: c.id, name: c.name, version: p.expected_version + 1, stage: next }
      },
    ),
  },
  crm_history: tool(
    'crm',
    'Read lifecycle milestones, loss reasons and the private history of one customer.',
    { customer_ref: ref },
    false,
    async (e, a, p) => {
      const c = await getVisibleEntity(e, a, 'customer', p.customer_ref, false, true)
      const v = visibility(a, 'customer', 'c')
      const { results: items } = await e.DB.prepare(
        `SELECT h.stage,h.reason,h.happened_at,u.name FROM crm_history h JOIN users u ON h.user_id=u.id JOIN customers c ON c.org_id=h.org_id AND c.id=h.customer_id WHERE ${v.sql} AND c.id=? ORDER BY h.seq DESC LIMIT 100`,
      )
        .bind(...v.params, c.id)
        .all()
      return { name: c.name, version: c.version, items }
    },
  ),
}
