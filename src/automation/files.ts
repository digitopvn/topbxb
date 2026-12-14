import { z } from 'zod'
import { AppError, mutate, type Actor, type Env, type Tool } from '../shared.js'
import { getVisibleEntity, visibility } from '../work/access.js'
import { unavailable } from './common.js'

export const types = z.enum([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'video/mp4',
  'text/plain',
  'text/csv',
])
const context = { kind: z.enum(['customer', 'project', 'task']), ref: z.string().min(1).max(256) }
const fileRef = { file_ref: z.uuid() }
const read = { scope: 'work:read', feature: 'files' }
const write = { ...read, scope: 'work:write', write: true }
type Kind = z.infer<typeof context.kind>
export type StoredFile = {
  id: string
  org_id: string
  uploader: string
  root_id: string
  version: number
  kind: Kind
  entity_id: string
  name: string
  mime: string
  size: number
  sha256: string
  object_key: string
  status: string
  expires_at: string
}

export async function file(env: Env, actor: Actor, id: string, write = false, state = 'ready') {
  const row = await env.DB.prepare('SELECT * FROM files WHERE org_id=? AND id=? AND status=?')
    .bind(actor.orgId, id, state)
    .first<StoredFile>()
  if (!row || (write && row.uploader !== actor.userId)) throw unavailable()
  if (state !== 'ready' && Date.parse(row.expires_at) <= Date.now()) throw unavailable()
  const entity = await getVisibleEntity(env, actor, row.kind, row.entity_id, write)
  if (entity.id !== row.entity_id) throw unavailable()
  return row
}

function metadata(f: StoredFile) {
  return { file_ref: f.id, version: f.version, name: f.name, mime: f.mime, size: f.size, sha256: f.sha256 }
}

// A secondary link helps discovery. It never grants access to the source file.
export function fileAccess(actor: Actor, write = false) {
  const kinds: Kind[] = ['task', 'customer', 'project']
  const filters = kinds.map((k) => visibility(actor, k, 'e', write))
  const sql = kinds.map(
    (k, i) => `(f.kind='${k}' AND EXISTS (
    SELECT 1 FROM ${k}s e WHERE e.id=f.entity_id AND e.archived=0 AND ${filters[i].sql}
    ${k === 'task' ? 'AND EXISTS (SELECT 1 FROM projects p WHERE p.org_id=e.org_id AND p.id=e.project_id AND p.archived=0)' : ''}))`,
  )
  return { sql: '(' + sql.join(' OR ') + ')', params: filters.flatMap((f) => f.params) }
}

export const fileTools: Record<string, Tool> = {
  files_prepare_upload: {
    ...write,
    description:
      'Prepare a private upload to a task, customer or project. PUT the exact bytes outside chat, then finalize.',
    input: z.strictObject({
      ...context,
      name: z
        .string()
        .trim()
        .min(1)
        .max(150)
        .regex(/^[^/\\\x00-\x1f\x7f]+$/),
      mime: types,
      size: z
        .number()
        .int()
        .min(1)
        .max(25 * 1024 * 1024),
      sha256: z.string().regex(/^[a-fA-F0-9]{64}$/),
      version_of: z.uuid().optional(),
    }),
    async run(env, actor, a) {
      const entity = await getVisibleEntity(env, actor, a.kind, a.ref, true)
      const previous = a.version_of && (await file(env, actor, a.version_of, true))
      if (previous && (previous.entity_id !== entity.id || previous.kind !== a.kind)) throw unavailable()
      const id = crypto.randomUUID()
      const root = previous ? previous.root_id : id
      const expires = new Date(Date.now() + 900000).toISOString()
      await mutate(
        env,
        actor,
        [
          env.DB.prepare(
            `INSERT INTO files
        (id,org_id,uploader,root_id,version,name,kind,entity_id,mime,size,sha256,status,created_at,expires_at)
        VALUES(?,?,?,?,(SELECT COALESCE(MAX(version),0)+1 FROM files WHERE org_id=? AND root_id=?),
        ?,?,?,?,?,?,'pending',?,?)`,
          ).bind(
            id,
            actor.orgId,
            actor.userId,
            root,
            actor.orgId,
            root,
            a.name,
            a.kind,
            entity.id,
            a.mime,
            a.size,
            a.sha256.toLowerCase(),
            new Date().toISOString(),
            expires,
          ),
        ],
        'file',
        id,
        'files_prepare_upload',
      )
      return { file_ref: id, upload_path: '/v1/files/' + id + '/content', method: 'PUT', expires_at: expires }
    },
  },
  files_finalize: {
    ...write,
    description: 'Publish a verified upload to the source record, keeping prior versions.',
    input: z.strictObject(fileRef),
    async run(env, actor, a) {
      const f = await file(env, actor, a.file_ref, true, 'uploaded')
      const access = fileAccess(actor, true)
      await mutate(
        env,
        actor,
        [
          env.DB.prepare(
            `UPDATE files AS f SET status='ready' WHERE org_id=? AND id=?
        AND status='uploaded' AND uploader=? AND expires_at>? AND object_key IS NOT NULL AND ${access.sql}`,
          ).bind(actor.orgId, f.id, actor.userId, new Date().toISOString(), ...access.params),
        ],
        'file',
        f.id,
        'files_finalize',
      )
      return metadata(f)
    },
  },
  files_link: {
    ...write,
    description: 'Attach your existing file to another accessible item. Source permissions still apply.',
    input: z.strictObject({ ...fileRef, ...context }),
    async run(env, actor, a) {
      const f = await file(env, actor, a.file_ref, true)
      const entity = await getVisibleEntity(env, actor, a.kind, a.ref, true)
      await mutate(
        env,
        actor,
        [env.DB.prepare('INSERT INTO file_links VALUES(?,?,?,?)').bind(actor.orgId, f.id, a.kind, entity.id)],
        'file',
        f.id,
        'files_link',
      )
      return metadata(f)
    },
  },
  files_list: {
    ...read,
    description: 'List accessible files for an item, including separate versions.',
    input: z.strictObject({
      ...context,
      limit: z.number().int().min(1).max(100).default(20),
      before: z.uuid().optional(),
    }),
    async run(env, actor, a) {
      const entity = await getVisibleEntity(env, actor, a.kind, a.ref)
      const v = fileAccess(actor)
      const { results } = await env.DB.prepare(
        `SELECT f.* FROM files f WHERE f.org_id=? AND f.status='ready'
        AND ((f.kind=? AND f.entity_id=?) OR EXISTS (SELECT 1 FROM file_links l WHERE l.org_id=f.org_id
          AND l.file_id=f.id AND l.kind=? AND l.entity_id=?)) AND ${v.sql}
        AND (? IS NULL OR (f.created_at,f.id)<(SELECT created_at,id FROM files WHERE org_id=f.org_id AND id=?))
        ORDER BY f.created_at DESC,f.id DESC LIMIT ?`,
      )
        .bind(
          actor.orgId,
          a.kind,
          entity.id,
          a.kind,
          entity.id,
          ...v.params,
          a.before ?? null,
          a.before ?? null,
          a.limit + 1,
        )
        .all<StoredFile>()
      return {
        files: results.slice(0, a.limit).map(metadata),
        next: results.length > a.limit ? results[a.limit - 1].id : null,
      }
    },
  },
  files_open: {
    ...read,
    description: 'Get an authenticated download path. The download rechecks current source permissions.',
    input: z.strictObject(fileRef),
    async run(env, actor, a) {
      const f = await file(env, actor, a.file_ref)
      return { ...metadata(f), download_path: '/v1/files/' + f.id + '/content' }
    },
  },
}
