import { Hono } from 'hono'
import { z } from 'zod'
import { AppError, type Actor, type Env } from '../shared.js'
import { sha256, unavailable } from '../automation/common.js'
import { attachment, bytesOf, matchesType } from '../automation/file-routes.js'
import { types } from '../automation/files.js'
import { conflict, guarded, parse, save, version, type PersonalContext } from './store.js'

const suffixes: Record<z.infer<typeof types>, string[]> = {
  'application/pdf': ['pdf'],
  'image/jpeg': ['jpg', 'jpeg'],
  'image/png': ['png'],
  'image/webp': ['webp'],
  'video/mp4': ['mp4'],
  'text/plain': ['txt'],
  'text/csv': ['csv'],
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['docx'],
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['xlsx'],
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': ['pptx'],
}
const filename = z
  .string()
  .trim()
  .min(1)
  .max(150)
  .regex(/^[^/\\\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]+$/)
const patch = z.strictObject({
  name: filename.optional(),
  archived: z.boolean(),
  expected_version: version.positive(),
})
const sizeLimit = 25 * 1024 * 1024

function invalid() {
  return new AppError('INVALID_FILE', 'Use a supported file up to 25 MiB with a matching extension.', 422)
}

function checkName(name: string, mime: z.infer<typeof types>) {
  const dot = name.lastIndexOf('.')
  if (dot < 1 || !suffixes[mime].includes(name.slice(dot + 1).toLowerCase())) throw invalid()
}

function uploadName(encoded = '') {
  try {
    return filename.parse(decodeURIComponent(encoded))
  } catch {
    throw invalid()
  }
}

type Document = {
  name: string
  mime: z.infer<typeof types>
  size: number
  sha256: string
  object_key: string
  version: number
}

async function lookup(env: Env, actor: Actor, id: string, insert?: D1PreparedStatement) {
  const select = env.DB.prepare(
    'SELECT name,mime,size,sha256,object_key,version FROM personal_documents WHERE org_id=? AND user_id=? AND id=?',
  ).bind(actor.orgId, actor.userId, id)
  const rows = await guarded(env, actor, insert ? [insert, select] : [select])
  return rows.at(-1)![0] as Document | undefined
}

export const documentRoutes = new Hono<PersonalContext>()

documentRoutes.put('/:id', async (c) => {
  const actor = c.get('actor')
  const id = parse(z.uuid(), c.req.param('id'))
  const name = uploadName(c.req.header('x-file-name'))
  const declared = c.req.header('x-file-size') ?? ''
  const size = Number(declared)
  const type = types.safeParse(c.req.header('content-type')?.split(';')[0].trim().toLowerCase())
  if (!type.success || !/^[1-9]\d{0,7}$/.test(declared) || size > sizeLimit) throw invalid()
  const mime = type.data
  checkName(name, mime)
  const bytes = await bytesOf(c.req.raw.body, size)
  if (!matchesType(bytes, mime)) throw invalid()
  const hash = await sha256(bytes.buffer)
  const receipt = (doc: Document) => {
    if (doc.sha256 !== hash || doc.name !== name || doc.mime !== mime || doc.version !== 1) throw conflict()
    return c.json({ id, version: 1 })
  }
  const prior = await lookup(c.env, actor, id)
  if (prior) return receipt(prior)

  // Competing PUTs never share an object key. Only clean up a proven loser, never a
  // possible winner after an uncertain database commit. Retrying the UUID reconciles it.
  const key = actor.orgId + '/personal/' + actor.userId + '/' + crypto.randomUUID()
  const insert = c.env.DB.prepare(
    'INSERT INTO personal_documents(org_id,user_id,id,name,mime,size,sha256,object_key,updated_at) ' +
      'VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(org_id,user_id,id) DO NOTHING',
  ).bind(actor.orgId, actor.userId, id, name, mime, size, hash, key, new Date().toISOString())
  await c.env.FILES.put(key, bytes.buffer)
  let saved
  try {
    saved = await lookup(c.env, actor, id, insert)
  } catch (error) {
    if (error instanceof AppError && error.code === 'WORKSPACE_CHANGED') await c.env.FILES.delete(key)
    throw error
  }
  if (!saved) throw unavailable()
  if (saved.object_key !== key) await c.env.FILES.delete(key)
  return receipt(saved)
})

documentRoutes.get('/:id', async (c) => {
  const actor = c.get('actor')
  const id = parse(z.uuid(), c.req.param('id'))
  const doc = await lookup(c.env, actor, id)
  if (!doc) throw unavailable()
  const blob = await c.env.FILES.get(doc.object_key)
  if (!blob || blob.size !== doc.size) throw unavailable()
  const bytes = await blob.arrayBuffer()
  if ((await sha256(bytes)) !== doc.sha256) throw invalid()
  const current = await lookup(c.env, actor, id)
  if (!current || current.object_key !== doc.object_key) throw unavailable()
  return attachment(bytes, current.name, current.mime)
})

documentRoutes.patch('/:id', async (c) => {
  const actor = c.get('actor')
  const id = parse(z.uuid(), c.req.param('id'))
  const edit = parse(patch, await c.req.json().catch(() => null))
  const doc = await lookup(c.env, actor, id)
  if (!doc) throw unavailable()
  const name = edit.name ?? doc.name
  checkName(name, doc.mime)
  return c.json(
    await save(c.env, actor, edit.expected_version, {
      table: 'personal_documents',
      id,
      fields: { name, archived: +edit.archived },
    }),
  )
})
