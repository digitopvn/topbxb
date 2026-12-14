import { parse } from 'csv-parse/browser/esm/sync'
import { z } from 'zod'
import { AppError, type Actor, type Env } from '../shared.js'
import { deadline } from '../work/core.js'
import { member, team, getVisibleEntity, validateAssignee } from '../work/access.js'
import { sha256, unavailable } from './common.js'

export const formats = {
  members: 'external_id,email',
  customers: 'external_id,name,kind,owner,email,phone,notes,next_step',
  projects: 'external_id,name,team,customer,description',
  tasks: 'external_id,title,project,parent,assignee,description,due_at,due_date,timezone',
  relations: 'external_id,from_kind,from_ref,to_kind,to_ref,relation',
}
export const csvKind = z.enum(['members', 'customers', 'projects', 'tasks', 'relations'])
export type CsvKind = z.infer<typeof csvKind>
type Kind = 'task' | 'customer' | 'project'
type Row = Record<string, string>
type Existing = { kind: CsvKind; external_id: string; digest: string; entity_id: string }
type Resolved = { table: string; values: Record<string, string | null>; id: string }
const entity = z.enum(['task', 'project', 'customer'])
const name = z.string().min(1).max(200)

async function resolveRow(
  env: Env,
  a: Actor,
  kind: CsvKind,
  row: Row,
  id: string,
  previous: Map<string, Existing>,
  parents: Map<string, string>,
  expires: string,
): Promise<Resolved> {
  const lookup = async (type: Kind, value: string, write = true) => {
    const mapped = value.startsWith('@') ? previous.get(type + 's:' + value.slice(1))?.entity_id : value
    if (!mapped) throw unavailable()
    const found = await getVisibleEntity(env, a, type, mapped, write)
    if (value.startsWith('@') && found.id !== mapped) throw unavailable()
    return found
  }
  switch (kind) {
    case 'members': {
      const email = z.email().parse(row.email).toLowerCase()
      const duplicate = await env.DB.prepare(
        `SELECT 1 FROM users u JOIN memberships m ON m.user_id=u.id
        WHERE m.org_id=? AND u.email=? UNION ALL SELECT 1 FROM invites WHERE org_id=? AND email=?`,
      )
        .bind(a.orgId, email, a.orgId, email)
        .first()
      if (duplicate) throw new AppError('ALREADY_EXISTS', 'This member or invitation already exists.')
      return {
        table: 'invites',
        id: email,
        values: { email, role: 'member', invited_by: a.userId, expires_at: expires },
      }
    }
    case 'customers': {
      const owner = row.owner ? await member(env, a, row.owner) : null
      if (owner?.role === 'viewer') throw unavailable()
      return {
        table: kind,
        id,
        values: {
          id,
          name: name.parse(row.name),
          kind: z.enum(['company', 'individual']).parse(row.kind || 'company'),
          owner_id: owner?.id ?? a.userId,
          email: row.email ? z.email().parse(row.email).toLowerCase() : null,
          phone: row.phone
            ? z
                .string()
                .regex(/^[+\d(][\d() .-]{4,39}$/)
                .parse(row.phone)
            : null,
          notes: row.notes || null,
          next_step: row.next_step || null,
        },
      }
    }
    case 'projects': {
      const assigned = await team(env, a, name.parse(row.team), true)
      const customer = row.customer ? await lookup('customer', row.customer) : null
      return {
        table: kind,
        id,
        values: {
          id,
          name: name.parse(row.name),
          team_id: assigned.id,
          customer_id: customer?.id ?? null,
          description: row.description || null,
        },
      }
    }
    case 'tasks': {
      const project = await lookup('project', name.parse(row.project))
      const assignee = row.assignee ? await validateAssignee(env, a, project.id, row.assignee) : null
      const parent =
        row.parent &&
        (row.parent.startsWith('@') && parents.has(row.parent)
          ? { id: previous.get('tasks:' + row.parent.slice(1))!.entity_id, project_id: parents.get(row.parent) }
          : await lookup('task', row.parent))
      if (parent && parent.project_id !== project.id)
        throw new AppError('INVALID_PARENT', 'Parent must be in this project.')
      const due = deadline({
        due_at: row.due_at || null,
        due_date: row.due_date || null,
        timezone: row.timezone || undefined,
      })
      parents.set('@' + row.external_id, project.id)
      return {
        table: kind,
        id,
        values: {
          id,
          title: name.parse(row.title),
          project_id: project.id,
          parent_id: parent ? parent.id : null,
          assignee_id: assignee,
          description: row.description || null,
          ...due,
        },
      }
    }
    case 'relations': {
      const from = entity.parse(row.from_kind),
        to = entity.parse(row.to_kind)
      const left = await lookup(from, name.parse(row.from_ref)),
        right = await lookup(to, name.parse(row.to_ref))
      if (left.id === right.id && from === to) throw new AppError('INVALID_LINK', 'Choose two different items.')
      const relation = z.enum(['related', 'stakeholder', 'deliverable']).parse(row.relation || 'related')
      const linked = await env.DB.prepare(
        'SELECT 1 FROM entity_links WHERE org_id=? AND from_kind=? AND from_id=? AND to_kind=? AND to_id=? AND relation=?',
      )
        .bind(a.orgId, from, left.id, to, right.id, relation)
        .first()
      if (linked) throw new AppError('ALREADY_LINKED', 'This link already exists.')
      return {
        table: 'entity_links',
        id,
        values: { from_kind: from, from_id: left.id, to_kind: to, to_id: right.id, relation },
      }
    }
  }
}

function parseCsv(csv: string, kind: CsvKind): string[][] {
  let records: string[][]
  try {
    records = parse(csv, {
      bom: true,
      skip_empty_lines: true,
      relax_column_count: true,
      trim: true,
      max_record_size: 16000,
    }) as string[][]
  } catch {
    throw new AppError('INVALID_CSV', 'Use UTF-8 CSV with quoted fields and the correct template.')
  }
  const header = records.shift()
  if (JSON.stringify(header) !== JSON.stringify(formats[kind].split(','))) {
    throw new AppError('INVALID_HEADERS', 'Use only these columns in order.', 400, { header: formats[kind] })
  }
  if (!records.length || records.length > 25)
    throw new AppError('INVALID_BATCH_SIZE', 'Use between 1 and 25 rows per batch.')
  return records
}

export async function prepareBatch(
  env: Env,
  actor: Actor,
  source: string,
  kind: CsvKind,
  csv: string,
  job: string,
  created: string,
) {
  const rows = parseCsv(csv, kind)
  const fields = formats[kind].split(',')
  const { results } = await env.DB.prepare(
    'SELECT kind,external_id,digest,entity_id FROM import_rows WHERE org_id=? AND source=?',
  )
    .bind(actor.orgId, source)
    .all<Existing>()
  const previous = new Map(results.map((r) => [r.kind + ':' + r.external_id, r]))
  const seen = new Set<string>()
  const parents = new Map<string, string>()
  const errors: { row: number; code: string }[] = []
  const statements: D1PreparedStatement[] = []
  const resolved: unknown[] = []
  const expires = new Date(Date.parse(created) + 7 * 86400000).toISOString()
  let skipped = 0
  for (const [i, values] of rows.entries()) {
    try {
      if (values.length !== fields.length || values.some((s) => s.length > 4000 || s.includes('\0'))) {
        throw new AppError('INVALID_COLUMNS', 'Check column count and cell length.')
      }
      const row: Row = Object.fromEntries(fields.map((field, n) => [field, values[n].trim()]))
      const key = kind + ':' + name.parse(row.external_id)
      if (seen.has(key)) throw new AppError('DUPLICATE_ROW', 'Each source key must be unique.')
      seen.add(key)
      const hash = await sha256(JSON.stringify(row))
      const existing = previous.get(key)
      if (existing) {
        if (existing.digest !== hash) throw new AppError('SOURCE_CONFLICT', 'This source row has changed.')
        skipped++
        resolved.push(['skip', existing.entity_id])
        continue
      }
      // Replay of this preview must resolve to the same parent, team, member and related records.
      const item = await resolveRow(env, actor, kind, row, job + '-' + i, previous, parents, expires)
      if (kind === 'members' || kind === 'relations') {
        const identity = 'unique:' + JSON.stringify(item.values)
        if (seen.has(identity)) throw new AppError('DUPLICATE_ROW', 'This entry already appears in this batch.')
        seen.add(identity)
      }
      resolved.push(item)
      const columns = Object.keys(item.values)
      statements.push(
        env.DB.prepare(
          `INSERT INTO ${item.table} (org_id,${columns.join(',')})
        VALUES(?,${columns.map(() => '?').join(',')})`,
        ).bind(actor.orgId, ...Object.values(item.values)),
      )
      statements.push(
        env.DB.prepare('INSERT INTO import_rows VALUES(?,?,?,?,?,?,?)').bind(
          actor.orgId,
          source,
          kind,
          row.external_id,
          hash,
          item.id,
          job,
        ),
      )
      previous.set(key, { kind, external_id: row.external_id, digest: hash, entity_id: item.id })
    } catch (error) {
      if (!(error instanceof AppError || error instanceof z.ZodError)) throw error
      errors.push({ row: i + 2, code: error instanceof AppError ? error.code : 'INVALID_VALUE' })
    }
  }
  const digest = await sha256(JSON.stringify([actor.orgId, actor.userId, source, kind, job, csv, resolved]))
  return { digest, skipped, errors, statements, row_count: rows.length, create: statements.length / 2 }
}
