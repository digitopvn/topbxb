import { z } from 'zod'
import type { Actor, Env } from '../shared.js'
import {
  admin,
  customerOwnerCanRead,
  denied,
  getVisibleEntity,
  local,
  member,
  missing,
  visibility,
  type Row,
} from './access.js'
import {
  commit,
  create,
  invalid,
  normalize,
  note,
  paginate,
  patch,
  ref,
  search,
  tool,
  version,
} from './core.js'
import { projects } from './projects.js'
import { metrics, taskRows } from './reports.js'

const contact = {
  email: z.string().trim().email().max(320).nullish(),
  phone: z
    .string()
    .trim()
    .regex(/^[+\d(][\d() .-]{4,39}$/)
    .nullish(),
}
const fields = {
  ...contact,
  kind: z.enum(['company', 'individual']).optional(),
  owner_ref: ref.nullish(),
  notes: note.nullish(),
  last_contact_at: z.iso.datetime({ offset: true }).nullish(),
  next_step: note.nullish(),
}
const edit = { customer_ref: ref, ...version }
const phoneKey = (text: string) => text.replace(/\D/g, '').replace(/^(?:0084|84)(?=\d{9}$)/, '0')
async function list(env: Env, a: Actor, archived = false) {
  const v = visibility(a, 'customer', 'c')
  const { results } = await env.DB.prepare(
    `SELECT c.id ref,c.kind,c.name,c.email,c.phone,c.version,c.owner_id owner_ref,
    u.name owner_name,c.next_step,c.last_contact_at FROM customers c LEFT JOIN users u ON u.id=c.owner_id
    WHERE ${v.sql} AND c.archived=? ORDER BY c.name,c.id`,
  )
    .bind(...v.params, +archived)
    .all<Row & { ref: string }>()
  return results
}
async function save(env: Env, a: Actor, args: Row, archived?: boolean) {
  if (!admin(a) && a.role !== 'lead') denied(a)
  const current = args.customer_ref
    ? await getVisibleEntity(env, a, 'customer', args.customer_ref, true, archived === false)
    : undefined
  const id = current?.id ?? crypto.randomUUID()
  const name = args.name ?? current?.name
  const email = args.email?.toLowerCase() ?? args.email
  const owner = args.owner_ref && (await member(env, a, args.owner_ref))
  if (owner?.role === 'viewer') denied(a)
  // Check a proposed owner as the recipient after assignment. Their current
  // lack of ownership is fine, but a live user or team deny still applies.
  const guard =
    current && owner
      ? {
          sql: `EXISTS (SELECT 1 FROM (SELECT ? org_id, ? id, ? owner_id) candidate
      WHERE ${customerOwnerCanRead('candidate')})`,
          params: [a.orgId, id, owner.id],
        }
      : undefined
  if (
    guard &&
    !(await env.DB.prepare('SELECT 1 WHERE ' + guard.sql)
      .bind(...guard.params)
      .first())
  )
    invalid(
      a,
      'Choose an owner who can access this customer.',
      'Chọn người phụ trách có quyền xem khách hàng này.',
    )
  const duplicates =
    archived === undefined
      ? (await list(env, a))
          .filter(
            (r) =>
              r.ref !== id &&
              (normalize(r.name) === normalize(name) ||
                (email && r.email?.toLowerCase() === email) ||
                (args.phone && r.phone && phoneKey(args.phone) === phoneKey(r.phone))),
          )
          .slice(0, 5)
          .map(({ ref, name }) => ({ ref, name }))
      : []
  const data = {
    name: args.name,
    email,
    kind: args.kind,
    phone: args.phone,
    notes: args.notes,
    owner_id: args.owner_ref === null ? null : owner?.id,
    next_step: args.next_step,
    last_contact_at: args.last_contact_at
      ? new Date(args.last_contact_at).toISOString()
      : args.last_contact_at,
    archived: archived === undefined ? undefined : +archived,
  }
  if (!Object.values(data).some((v) => v !== undefined))
    invalid(a, 'Provide a field to update.', 'Hãy chọn trường cần sửa.')
  const statement = current
    ? patch(env, a, 'customer', id, args.expected_version, data, guard)
    : create(env, a, 'customer', {
        id,
        name,
        kind: args.kind ?? 'company',
        email: email ?? null,
        phone: args.phone ?? null,
        notes: args.notes ?? null,
        owner_id: args.owner_ref === null ? null : (owner?.id ?? a.userId),
        last_contact_at: data.last_contact_at ?? null,
        next_step: args.next_step ?? null,
      })
  const action = !current ? 'create' : archived === undefined ? 'update' : archived ? 'archive' : 'restore'
  await commit(env, a, [statement], 'customer', id, 'customers_' + action)
  return {
    ref: id,
    name,
    version: current ? args.expected_version + 1 : 1,
    archived: !!archived,
    duplicates,
    summary: local(a, `Saved customer “${name}”.`, `Đã lưu khách hàng “${name}”.`),
  }
}
export const customerTools = {
  customers_create: tool(
    'customers',
    'Create a company or individual. Returns possible duplicates without merging.',
    { name: ref, ...fields },
    true,
    save,
  ),
  customers_update: tool(
    'customers',
    'Update customer details, owner or next action.',
    { ...edit, name: ref.optional(), ...fields },
    true,
    save,
  ),
  customers_archive: tool(
    'customers',
    'Archive a customer without deleting projects or contacts.',
    edit,
    true,
    (e, a, x) => save(e, a, x, true),
  ),
  customers_restore: tool('customers', 'Restore a customer.', edit, true, (e, a, x) => save(e, a, x, false)),
  customers_find: tool(
    'customers',
    'Find customers by name, phone or email.',
    search,
    false,
    async (env, a, args) => {
      const q = normalize(args.q ?? '')
      const rows = (await list(env, a, args.archived)).filter(
        (r) =>
          !q ||
          normalize(r.name).includes(q) ||
          r.email?.toLowerCase().includes(q) ||
          (phoneKey(q) && r.phone && phoneKey(r.phone).includes(phoneKey(q))),
      )
      return {
        ...paginate(rows, args),
        summary: local(a, `${rows.length} customers.`, `${rows.length} khách hàng.`),
      }
    },
  ),
  customers_get: tool(
    'customers',
    'Get contacts, recent activity and current project progress.',
    { customer_ref: ref },
    false,
    async (env, a, args) => {
      const c = await getVisibleEntity(env, a, 'customer', args.customer_ref, false, true)
      const { results: contacts } = await env.DB.prepare(
        `SELECT ct.id ref,ct.name,ct.email,ct.phone,cc.role,cc.valid_until
      FROM customer_contacts cc JOIN contacts ct ON cc.org_id=ct.org_id AND cc.contact_id=ct.id
      WHERE cc.org_id=? AND cc.customer_id=? ORDER BY ct.name LIMIT 100`,
      )
        .bind(a.orgId, c.id)
        .all()
      const { results: history } = await env.DB.prepare(
        `SELECT action,created_at FROM audit_events WHERE org_id=? AND entity='customer'
      AND ref=? ORDER BY seq DESC LIMIT 20`,
      )
        .bind(a.orgId, c.id)
        .all()
      const rows = await taskRows(env, a, { customer: c.id })
      const { id, org_id, owner_id, ...details } = c
      return {
        ...details,
        ref: id,
        owner_ref: owner_id,
        contacts,
        history,
        projects: (await projects(env, a, false, id)).slice(0, 20),
        ...metrics(a, rows),
        attention: rows.filter((r) => r.overdue || r.status === 'blocked').slice(0, 20),
      }
    },
  ),
  customers_add_contact: tool(
    'customers',
    'Add a new contact by name or reuse an accessible contact_ref.',
    {
      ...edit,
      name: ref.optional(),
      contact_ref: ref.optional(),
      ...contact,
      role: ref.optional(),
      valid_until: z.iso.date().optional(),
    },
    true,
    async (env, a, args) => {
      const customer = await getVisibleEntity(env, a, 'customer', args.customer_ref, true)
      const id = args.contact_ref ?? crypto.randomUUID()
      const batch = [patch(env, a, 'customer', customer.id, args.expected_version, {})]
      if (args.contact_ref) {
        const v = visibility(a, 'customer', 'c')
        const allowed = await env.DB.prepare(
          `SELECT 1 FROM customer_contacts cc JOIN customers c
          ON cc.org_id=c.org_id AND cc.customer_id=c.id WHERE cc.contact_id=? AND ${v.sql} LIMIT 1`,
        )
          .bind(id, ...v.params)
          .first()
        if (!allowed) missing(a)
      } else {
        if (!args.name)
          invalid(a, 'Provide a name or an existing contact.', 'Cần tên hoặc người liên hệ đã có.')
        batch.push(
          env.DB.prepare('INSERT INTO contacts(id,org_id,name,email,phone) VALUES(?,?,?,?,?)').bind(
            id,
            a.orgId,
            args.name,
            args.email?.toLowerCase() ?? null,
            args.phone ?? null,
          ),
        )
      }
      batch.push(
        env.DB.prepare(
          'INSERT INTO customer_contacts(org_id,customer_id,contact_id,role,valid_until) VALUES(?,?,?,?,?)',
        ).bind(a.orgId, customer.id, id, args.role ?? null, args.valid_until ?? null),
      )
      await commit(env, a, batch, 'customer', customer.id, 'customers_add_contact')
      return {
        ref: customer.id,
        contact_ref: id,
        version: args.expected_version + 1,
        summary: local(a, 'Contact added.', 'Đã thêm người liên hệ.'),
      }
    },
  ),
}
