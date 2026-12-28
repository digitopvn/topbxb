import { Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { z } from 'zod'
import { AppError, digest } from '../shared.js'
import { validAvatar } from './avatar.js'
import { documentRoutes } from './documents.js'
import { changed, guarded, parse, save, version, type PersonalContext } from './store.js'

const label = z
  .string()
  .trim()
  .max(100)
  .regex(/^[^\x00-\x1f\x7f]*$/)
const profile = z.strictObject({
  display_name: label,
  bio: z.string().max(1000),
  job_title: label,
  avatar: z.string().refine(validAvatar),
  expected_version: version,
})
const note = z.strictObject({
  title: z.string().trim().min(1).max(160),
  body: z.string().max(10000),
  archived: z.boolean(),
  expected_version: version,
})
const jsonLimit = bodyLimit({
  maxSize: 200 * 1024,
  onError: () => {
    throw new AppError('INVALID_INPUT', 'Reduce the image or text size.', 413)
  },
})

export const personalRoutes = new Hono<PersonalContext>()
personalRoutes.use('*', async (c, next) => {
  const a = c.get('actor')
  if (!a.sessionId || c.req.raw.headers.has('authorization') || c.req.raw.headers.has('x-webmcp'))
    throw new AppError('FORBIDDEN', 'Open your personal space in the signed-in workspace.', 403)
  if (c.req.header('x-workspace') !== (await digest(a.orgId + '/' + a.userId))) throw changed()
  if (c.req.method === 'PATCH' || (c.req.method === 'PUT' && !c.req.path.includes('/documents/'))) {
    if (c.req.header('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json')
      throw new AppError('INVALID_INPUT', 'Submit the fields as JSON.', 415)
    return jsonLimit(c, next)
  }
  await next()
})

const profileQuery =
  'SELECT display_name,bio,job_title,avatar,version FROM personal_profiles WHERE org_id=? AND user_id=?'
const emptyProfile = { display_name: '', bio: '', job_title: '', avatar: '', version: 0 }

personalRoutes.get('/profile', async (c) => {
  const actor = c.get('actor')
  const [[profile]] = await guarded(c.env, actor, [
    c.env.DB.prepare(profileQuery).bind(actor.orgId, actor.userId),
  ])
  return c.json({ profile: profile ?? emptyProfile })
})

const pageSize = 20
const listQuery = z.strictObject({
  section: z.enum(['notes', 'documents']).optional(),
  archived: z.enum(['0', '1']).optional(),
  cursor: z.string().max(80).optional(),
})
const position = z.tuple([z.iso.datetime({ precision: 3 }), z.uuid()])
const invalidCursor = () => new AppError('INVALID_CURSOR', 'Refresh your personal space.', 400)

function page(rows: Record<string, unknown>[]) {
  const last = rows[pageSize - 1]
  return {
    items: rows.slice(0, pageSize).map(({ updated_at, ...row }) => ({ ...row, archived: !!row.archived })),
    next: rows.length > pageSize ? `${last.updated_at}~${last.id}` : null,
  }
}

personalRoutes.get('/', async (c) => {
  const actor = c.get('actor')
  const { section, archived, cursor } = parse(listQuery, c.req.query())
  const db = c.env.DB
  const statements = [db.prepare(profileQuery).bind(actor.orgId, actor.userId)]
  const params: (string | number)[] = [actor.orgId, actor.userId]
  let where = 'WHERE org_id=? AND user_id=?'
  if (archived !== undefined) {
    where += ' AND archived=?'
    params.push(Number(archived))
  }
  if (cursor !== undefined) {
    const parsed = position.safeParse(cursor.split('~'))
    if (!section || !parsed.success) throw invalidCursor()
    const [at, id] = parsed.data
    // Validate the anchor inside the same scoped snapshot. The tie-breaker is ascending.
    statements.push(
      db
        .prepare(`SELECT 1 FROM personal_${section} ${where} AND id=? AND updated_at=?`)
        .bind(...params, id, at),
    )
    where += ' AND (updated_at<? OR (updated_at=? AND id>?))'
    params.push(at, at, id)
  }
  const recent = (sql: string) =>
    db.prepare(sql + ' ' + where + ' ORDER BY updated_at DESC,id ASC LIMIT ?').bind(...params, pageSize + 1)
  if (section !== 'documents')
    statements.push(recent('SELECT id,title,body,version,archived,updated_at FROM personal_notes'))
  if (section !== 'notes')
    statements.push(recent('SELECT id,name,mime,size,version,archived,updated_at FROM personal_documents'))
  const [[profile], ...pages] = await guarded(c.env, actor, statements)
  if (cursor !== undefined && !pages.shift()?.length) throw invalidCursor()
  const notes = page(section === 'documents' ? [] : pages.shift()!)
  const documents = page(section === 'notes' ? [] : pages.shift()!)
  return c.json({
    profile: profile ?? emptyProfile,
    notes: notes.items,
    documents: documents.items,
    next: { notes: notes.next, documents: documents.next },
  })
})

personalRoutes.put('/profile', async (c) => {
  const { display_name, bio, job_title, avatar, expected_version } = parse(
    profile,
    await c.req.json().catch(() => null),
  )
  return c.json(
    await save(c.env, c.get('actor'), expected_version, {
      table: 'personal_profiles',
      fields: { display_name, bio, job_title, avatar },
    }),
  )
})

personalRoutes.put('/notes/:id', async (c) => {
  const id = parse(z.uuid(), c.req.param('id'))
  const { title, body, archived, expected_version } = parse(note, await c.req.json().catch(() => null))
  return c.json(
    await save(c.env, c.get('actor'), expected_version, {
      table: 'personal_notes',
      id,
      fields: { title, body, archived: +archived },
    }),
  )
})

personalRoutes.route('/documents', documentRoutes)
