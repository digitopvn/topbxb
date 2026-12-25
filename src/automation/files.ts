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
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
])
// A macro-enabled file must not travel under a plain Office name, or the other way round.
const officeExtensions: Record<string, string> = {
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': '.xlsx',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': '.pptx',
}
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
  created_at: string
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
export function fileAccess(actor: Actor, kind: Kind, write = false) {
  // Compile one source kind at a time to stay below D1's expression depth limit.
  const v = visibility(actor, kind, 'e', write)
  const active =
    kind === 'task'
      ? 'AND EXISTS (SELECT 1 FROM projects p WHERE p.org_id=e.org_id AND p.id=e.project_id AND p.archived=0)'
      : ''
  return {
    cte: `WITH visible AS MATERIALIZED (SELECT e.id FROM ${kind}s e WHERE e.archived=0 AND ${v.sql} ${active})`,
    sql: `(f.kind='${kind}' AND f.entity_id IN (SELECT id FROM visible))`,
    params: v.params,
  }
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
      const extension = officeExtensions[a.mime as string]
      if (extension && !a.name.toLowerCase().endsWith(extension))
        throw new AppError('INVALID_FILE', 'Use a file name that ends with ' + extension + '.', 422)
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
      const access = fileAccess(actor, f.kind, true)
      await mutate(
        env,
        actor,
        [
          env.DB.prepare(
            `${access.cte} UPDATE files AS f SET status='ready' WHERE org_id=? AND id=?
        AND status='uploaded' AND uploader=? AND expires_at>? AND object_key IS NOT NULL AND ${access.sql}`,
          ).bind(...access.params, actor.orgId, f.id, actor.userId, new Date().toISOString()),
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
    description:
      'List accessible files for an item, with versions, can_upload and per-file can_version for this record.',
    input: z.strictObject({
      ...context,
      limit: z.number().int().min(1).max(100).default(20),
      before: z.uuid().optional(),
    }),
    async run(env, actor, a) {
      const entity = await getVisibleEntity(env, actor, a.kind, a.ref)
      const kinds: Kind[] = ['task', 'project', 'customer']
      const statements = kinds.map((kind) => {
        const v = fileAccess(actor, kind)
        return env.DB.prepare(
          `${v.cte} SELECT f.* FROM files f WHERE f.org_id=? AND f.status='ready'
        AND ((f.kind=? AND f.entity_id=?) OR EXISTS (SELECT 1 FROM file_links l WHERE l.org_id=f.org_id
          AND l.file_id=f.id AND l.kind=? AND l.entity_id=?)) AND ${v.sql}
        AND (? IS NULL OR (f.created_at,f.id)<(SELECT created_at,id FROM files WHERE org_id=f.org_id AND id=?))
        ORDER BY f.created_at DESC,f.id DESC LIMIT ?`,
        ).bind(
          ...v.params,
          actor.orgId,
          a.kind,
          entity.id,
          a.kind,
          entity.id,
          a.before ?? null,
          a.before ?? null,
          a.limit + 1,
        )
      })
      // Evaluate access once per list, independently of the number of file versions.
      const writing = fileAccess(actor, a.kind, true)
      statements.push(
        env.DB.prepare(writing.cte + ' SELECT id FROM visible WHERE id=?').bind(...writing.params, entity.id),
      )
      const pages = await env.DB.batch<StoredFile>(statements)
      const permission = pages.pop()
      const upload = !!permission?.results.length && actor.scopes.includes('work:write') && actor.role !== 'viewer'
      const results = pages
        .flatMap((r) => r.results)
        .sort((x, y) => y.created_at.localeCompare(x.created_at) || y.id.localeCompare(x.id))
      return {
        can_upload: upload,
        files: results.slice(0, a.limit).map((f) => ({
          ...metadata(f),
          own: f.kind === a.kind && f.entity_id === entity.id,
          can_version: upload && f.kind === a.kind && f.entity_id === entity.id && f.uploader === actor.userId,
        })),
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
