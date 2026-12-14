import { z } from 'zod'
import { manage } from '../manage.js'
import { AppError, mutate, type Actor, type Env } from '../shared.js'
import { getVisibleEntity, visibility, local, type Row } from '../work/access.js'
import { ref, tool, version, patch, normalize, page, invalid } from '../work/core.js'

async function visible(e: Env, a: Actor) {
  const v = visibility(a, 'customer', 'c')
  return (
    await e.DB.prepare(
      `SELECT c.id ref,c.name,c.phone,c.email,c.version FROM customers c WHERE ${v.sql} AND c.archived=0 ORDER BY c.name,c.id`,
    )
      .bind(...v.params)
      .all<Row>()
  ).results
}
function keys(c: Row) {
  return {
    name: normalize(c.name),
    email: c.email?.trim().toLowerCase(),
    phone: c.phone?.replace(/\D/g, '').replace(/^(?:0084|84)(?=\d{9}$)/, '0'),
  } as Row
}
// Keep the archived record, original ACL, project and financial history intact.
export const identityTools = {
  customers_duplicates: tool(
    'crm',
    'Suggest duplicate groups by normalized name, phone or email. Never merges automatically.',
    page,
    false,
    async (e, a, p) => {
      const groups = new Map<string, Row[]>()
      for (const c of await visible(e, a))
        for (const [field, value] of Object.entries(keys(c)))
          if (value) {
            const k = field + ':' + value
            const rows = groups.get(k) ?? []
            rows.push({ ref: c.ref, name: c.name, version: c.version })
            groups.set(k, rows)
          }
      const items = [...groups].filter(([, rows]) => rows.length > 1)
      const start = p.cursor ? items.findIndex(([, rows], i) => i + ':' + rows[0].ref === p.cursor) + 1 : 0
      if (!start && p.cursor) throw new AppError('INVALID_CURSOR', 'Refresh duplicates.', 400)
      const part = items.slice(start, start + p.limit)
      return {
        items: part.map(([key, records]) => ({ matched_by: key.split(':')[0], records })),
        total: items.length,
        next_cursor:
          start + part.length < items.length ? start + part.length - 1 + ':' + part.at(-1)![1][0].ref : null,
      }
    },
  ),
  customers_consolidate: manage(
    'crm',
    'After checking customers_duplicates, keep one customer and archive the duplicate. No records are deleted or reassigned. Restore the duplicate to undo.',
    {
      customer_ref: ref,
      ...version,
      duplicate_ref: ref,
      duplicate_version: version.expected_version,
      confirm: z.literal(true),
    },
    async (e, a, p) => {
      const [keep, drop] = await Promise.all([
        getVisibleEntity(e, a, 'customer', p.customer_ref, true),
        getVisibleEntity(e, a, 'customer', p.duplicate_ref, true),
      ])
      const first = keys(keep),
        second = keys(drop)
      if (keep.id === drop.id || !Object.keys(first).some((k) => first[k] && first[k] === second[k]))
        invalid(a, 'Pick two matching customers.', 'Hãy chọn hai hồ sơ trùng thông tin.')
      const guard = {
        sql: `NOT EXISTS(SELECT 1 FROM crm_duplicates WHERE org_id=? AND canonical_id=?)
 AND NOT EXISTS(SELECT 1 FROM finance_vendors WHERE org_id=? AND customer_id=?)
 AND NOT EXISTS(SELECT 1 FROM sales_records WHERE org_id=? AND customer_id=? AND archived=0)
 AND NOT EXISTS(SELECT 1 FROM projects WHERE org_id=? AND customer_id=? AND archived=0)`,
        params: [a.orgId, drop.id, a.orgId, drop.id, a.orgId, drop.id, a.orgId, drop.id],
      }
      await mutate(
        e,
        a,
        [
          patch(e, a, 'customer', keep.id, p.expected_version, {}),
          patch(e, a, 'customer', drop.id, p.duplicate_version, { archived: 1 }, guard),
          e.DB.prepare('INSERT INTO write_guard(ok) SELECT changes()'),
          e.DB.prepare('DELETE FROM write_guard'),
          e.DB.prepare('INSERT INTO crm_duplicates VALUES(?,?,?)').bind(a.orgId, drop.id, keep.id),
        ],
        'customer',
        keep.id,
        'customers_consolidate',
      )
      return {
        ref: keep.id,
        version: keep.version + 1,
        archived_ref: drop.id,
        restore_version: drop.version + 1,
        summary: local(
          a,
          'Duplicate archived. Its original history is intact.',
          'Đã lưu trữ hồ sơ trùng và giữ nguyên lịch sử.',
        ),
      }
    },
  ),
  customers_relate: {
    roles: ['owner', 'admin', 'lead'] as const,
    ...tool(
      'crm',
      'Add or remove a directed company relationship. Subsidiary links cannot contain a cycle.',
      {
        customer_ref: ref,
        ...version,
        related_ref: ref,
        relation: z.enum(['subsidiary', 'agency', 'partner', 'contact']),
        remove: z.boolean().default(false),
      },
      true,
      async (e, a, p) => {
        const from = await getVisibleEntity(e, a, 'customer', p.customer_ref, true),
          to = await getVisibleEntity(e, a, 'customer', p.related_ref, true)
        if (from.id === to.id) invalid(a, 'Choose a different customer.', 'Chọn một khách hàng khác.')
        const v = visibility(a, 'customer', 'rc', true)
        const guard = {
          sql: 'EXISTS (SELECT 1 FROM customers rc WHERE rc.id=? AND rc.archived=0 AND ' + v.sql + ')',
          params: [to.id, ...v.params],
        }
        const op = p.remove
          ? 'DELETE FROM crm_relations WHERE org_id=? AND parent_id=? AND child_id=? AND relation=?'
          : 'INSERT INTO crm_relations VALUES(?,?,?,?)'
        await mutate(
          e,
          a,
          [
            patch(e, a, 'customer', from.id, p.expected_version, {}, guard),
            e.DB.prepare(op).bind(a.orgId, from.id, to.id, p.relation),
            e.DB.prepare('INSERT INTO write_guard(ok) SELECT changes()'),
            e.DB.prepare('DELETE FROM write_guard'),
          ],
          'customer',
          from.id,
          'customers_relate',
        )
        return { ref: from.id, version: from.version + 1, name: from.name, related: to.name, relation: p.relation }
      },
    ),
  },
  customers_tree: tool(
    'crm',
    'Traverse visible direct and indirect customer relationships up to five levels.',
    { customer_ref: ref, depth: z.number().int().min(1).max(5).default(3) },
    false,
    async (e, a, p) => {
      const root = await getVisibleEntity(e, a, 'customer', p.customer_ref)
      const rows = await visible(e, a),
        names = new Map(rows.map((c) => [c.ref, c.name]))
      const links = (
        await e.DB.prepare(
          'SELECT parent_id,child_id,relation FROM crm_relations WHERE org_id=? ORDER BY relation,child_id',
        )
          .bind(a.orgId)
          .all<Row>()
      ).results
      const seen = new Set([root.id]),
        items = []
      let layer = new Set([root.id])
      for (let level = 1; level <= p.depth && layer.size; level++) {
        const next = new Set<string>()
        for (const r of links)
          if (layer.has(r.parent_id) && names.has(r.child_id)) {
            items.push({
              level,
              parent: names.get(r.parent_id),
              relation: r.relation,
              ref: r.child_id,
              name: names.get(r.child_id),
            })
            if (!seen.has(r.child_id)) {
              seen.add(r.child_id)
              next.add(r.child_id)
            }
          }
        layer = next
      }
      return { name: root.name, items }
    },
  ),
}
