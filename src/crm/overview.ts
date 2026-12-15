import { z } from 'zod'
import { manage } from '../manage.js'
import { customerOwnerCanRead, local, missing, visibility, type Row } from '../work/access.js'
import { invalid, normalize, page, paginate, ref, tool } from '../work/core.js'
import type { Env, Actor } from '../shared.js'
import { definitions, scalar, stage, validateFields } from './journey.js'
import { mutate } from '../shared.js'

const filters = {
  stage: stage.optional(),
  source: ref.optional(),
  field: z.string().max(60).optional(),
  equals: scalar.optional(),
  needs_follow_up: z.boolean().optional(),
}
const fieldName = z
  .string()
  .trim()
  .min(1)
  .max(60)
  .refine((v) => !['__proto__', 'constructor', 'prototype'].includes(v))
export async function profiles(e: Env, a: Actor): Promise<(Row & { ref: string })[]> {
  const v = visibility(a, 'customer', 'c')
  const { results } = await e.DB.prepare(
    `SELECT c.id ref,c.name,c.email,c.phone,c.version,c.next_step,c.last_contact_at,
 CASE WHEN ${customerOwnerCanRead('c')} THEN u.name END owner_name,p.next_on,p.follow_up_done,COALESCE(p.stage,'customer') stage,COALESCE(p.source,'direct') source,p.extras,
 (SELECT min(h.happened_at) FROM crm_history h WHERE h.org_id=c.org_id AND h.customer_id=c.id AND h.stage='new') entered,
 (SELECT min(h.happened_at) FROM crm_history h WHERE h.org_id=c.org_id AND h.customer_id=c.id AND h.stage='customer') converted
 FROM customers c LEFT JOIN crm_profiles p ON p.org_id=c.org_id AND p.customer_id=c.id LEFT JOIN users u ON u.id=c.owner_id
 WHERE c.archived=0 AND ${v.sql} ORDER BY p.next_on IS NULL,p.next_on,c.name,c.id`,
  )
    .bind(...v.params)
    .all<Row & { ref: string }>()
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' })
  return results.map(({ extras, ...r }) => {
    const reasons = [
      { reason: local(a, 'Contact available', 'Có thông tin liên hệ'), points: r.email || r.phone ? 20 : 0 },
      { reason: local(a, 'Assigned', 'Có người phụ trách'), points: r.owner_name ? 15 : 0 },
      { reason: local(a, 'Next step planned', 'Đã lên bước tiếp theo'), points: r.next_step ? 20 : 0 },
      {
        reason: local(a, 'Contacted in 30 days', 'Đã liên hệ trong 30 ngày'),
        points:
          r.last_contact_at &&
          r.last_contact_at <= new Date().toISOString() &&
          Date.now() - Date.parse(r.last_contact_at) <= 30 * 86400000
            ? 15
            : 0,
      },
      {
        reason: local(a, 'Lifecycle', 'Giai đoạn'),
        points: ({ qualified: 20, customer: 25, retained: 30, contacted: 10 } as Row)[r.stage] ?? 0,
      },
    ]
    const score = reasons.reduce((n, v) => n + v.points, 0)
    const due = r.next_on && r.next_on <= today
    return {
      ...r,
      follow_up_done: !!r.follow_up_done,
      fields: JSON.parse(extras ?? '{}'),
      score,
      reasons,
      classification:
        r.stage === 'lost' ? 'lost' : score >= 65 ? 'engaged' : score >= 40 ? 'developing' : 'incomplete',
      needs_follow_up: r.stage !== 'lost' && !!(due || (!r.next_step && !r.follow_up_done) || !r.owner_name),
      signal:
        r.stage === 'lost'
          ? null
          : due
            ? 'due'
            : !r.owner_name
              ? 'unassigned'
              : !r.next_step && !r.follow_up_done
                ? 'no_next_step'
                : null,
    }
  })
}
function matches(c: Row, f: Row) {
  return (
    (!f.stage || f.stage === c.stage) &&
    (!f.source || normalize(c.source) === normalize(f.source)) &&
    (!f.field || c.fields[f.field] === f.equals) &&
    (f.needs_follow_up === undefined || f.needs_follow_up === c.needs_follow_up)
  )
}
export const crmReads = {
  crm_overview: tool(
    'crm',
    'Find a visible prospect or customer, next step, reasons for its readiness score, saved segments and conversion gaps. Filters combine.',
    { ...page, ...filters, q: ref.optional(), segment: ref.optional(), customer_ref: ref.optional() },
    false,
    async (e, a, p) => {
      const [rows, fields, { results: saved }] = await Promise.all([
        profiles(e, a),
        definitions(e, a),
        e.DB.prepare('SELECT name,criteria FROM crm_segments WHERE org_id=? ORDER BY name')
          .bind(a.orgId)
          .all<Row>(),
      ])
      const segments = saved.map((r) => ({ name: r.name, criteria: JSON.parse(r.criteria) }))
      const rule = segments.find((s) => s.name === p.segment)
      if (p.segment && !rule) missing(a)
      if (!!p.field !== (p.equals !== undefined))
        invalid(a, 'Provide a field name and value together.', 'Chọn cả trường và giá trị.')
      if (p.field) await validateFields(e, a, { [p.field]: p.equals })
      const items = rows.filter(
        (r) =>
          (!p.customer_ref || r.ref === p.customer_ref) &&
          matches(r, p) &&
          (!rule || matches(r, rule.criteria)) &&
          (!p.q || normalize(r.name).includes(normalize(p.q))),
      )
      const leads = items.filter((c) => c.entered),
        converted = leads.filter((c) => c.converted)
      const counts = Object.fromEntries(
        stage.options.map((k) => [k, items.filter((c) => c.stage === k).length]),
      )
      const attention = items.filter((c) => c.needs_follow_up).length
      return {
        ...paginate(items, p),
        fields,
        segments,
        counts,
        total: items.length,
        attention,
        conversion: {
          leads: leads.length,
          converted: converted.length,
          percent: leads.length ? Math.round((100 * converted.length) / leads.length) : null,
          average_days: converted.length
            ? Math.round(
                converted.reduce((s, r) => s + (Date.parse(r.converted) - Date.parse(r.entered)), 0) /
                  86400000 /
                  converted.length,
              )
            : null,
        },
        score_model: 'readiness-v1',
        as_of: new Date().toISOString(),
        summary: local(a, attention + ' customers need attention.', attention + ' khách hàng cần theo dõi.'),
      }
    },
  ),
  fields_create: manage(
    'crm',
    'Define a customer field. Choice fields require distinct options.',
    {
      name: fieldName,
      kind: z.enum(['text', 'number', 'date', 'choice']),
      choices: z.array(ref).min(2).max(30).optional(),
    },
    async (e, a, p) => {
      if (
        (p.kind === 'choice') !== !!p.choices ||
        (p.choices && new Set(p.choices.map(normalize)).size !== p.choices.length)
      )
        invalid(
          a,
          'Choose at least two different options for a choice field.',
          'Tạo ít nhất hai lựa chọn khác nhau cho trường danh sách.',
        )
      await mutate(
        e,
        a,
        [
          e.DB.prepare('INSERT INTO crm_fields VALUES(?,?,?,?)').bind(
            a.orgId,
            p.name,
            p.kind,
            JSON.stringify(p.choices ?? []),
          ),
        ],
        'field',
        p.name,
        'fields_create',
      )
      return { name: p.name, kind: p.kind }
    },
  ),
  segments_create: manage(
    'crm',
    'Save a dynamic customer segment. Members see only their permitted customers.',
    { name: ref, ...filters },
    async (e, a, { name, ...f }) => {
      if (!Object.keys(f).length || !!f.field !== (f.equals !== undefined))
        invalid(a, 'Choose a filter and its value.', 'Chọn bộ lọc và giá trị.')
      if (f.field) await validateFields(e, a, { [f.field]: f.equals })
      await mutate(
        e,
        a,
        [e.DB.prepare('INSERT INTO crm_segments VALUES(?,?,?)').bind(a.orgId, name, JSON.stringify(f))],
        'segment',
        name,
        'segments_create',
      )
      return { name, criteria: f }
    },
  ),
}
