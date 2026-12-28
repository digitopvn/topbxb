import { Hono } from 'hono'
import { AppError, mutate, type Actor, type Env } from '../shared.js'
import { checkFeature, sha256, unavailable } from './common.js'
import { file, fileAccess } from './files.js'

export const fileRoutes = new Hono<{ Bindings: Env; Variables: { actor: Actor } }>()

// An Office file is a ZIP whose entry names stay readable. Require the main part of the
// named format and refuse a macro project, which these three types never carry.
function officeFile(bytes: Uint8Array, mainPart: string) {
  if (bytes[0] !== 80 || bytes[1] !== 75 || bytes[2] !== 3 || bytes[3] !== 4) return false
  const names = new TextDecoder('latin1').decode(bytes)
  return names.includes('[Content_Types].xml') && names.includes(mainPart) && !names.includes('vbaProject.bin')
}

export function matchesType(bytes: Uint8Array, mime: string) {
  const prefix = new TextDecoder().decode(bytes.subarray(0, 12))
  switch (mime) {
    case 'application/pdf':
      return prefix.startsWith('%PDF-')
    case 'image/jpeg':
      return bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
    case 'image/png':
      return [137, 80, 78, 71, 13, 10, 26, 10].every((n, i) => bytes[i] === n)
    case 'image/webp':
      return prefix.startsWith('RIFF') && prefix.endsWith('WEBP')
    case 'video/mp4':
      return new TextDecoder().decode(bytes.subarray(4, 8)) === 'ftyp'
    case 'text/plain':
    case 'text/csv':
      try {
        new TextDecoder('utf-8', { fatal: true }).decode(bytes)
        return !bytes.includes(0)
      } catch {
        return false
      }
    case 'application/vnd.openxmlformats-officedocument.wordprocessingml.document':
      return officeFile(bytes, 'word/document.xml')
    case 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':
      return officeFile(bytes, 'xl/workbook.xml')
    case 'application/vnd.openxmlformats-officedocument.presentationml.presentation':
      return officeFile(bytes, 'ppt/presentation.xml')
    default:
      return false
  }
}

function invalid() {
  return new AppError('INVALID_FILE', 'Check the file type, byte length and SHA-256 digest.', 422)
}

// Bound the body even with chunked requests or an inaccurate Content-Length.
export async function bytesOf(body: ReadableStream<Uint8Array> | null, size: number) {
  if (!body) throw invalid()
  const reader = body.getReader()
  const bytes = new Uint8Array(size)
  let offset = 0
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    if (offset + value.length > size) {
      await reader.cancel()
      throw invalid()
    }
    bytes.set(value, offset)
    offset += value.length
  }
  if (offset !== size) throw invalid()
  return bytes
}

fileRoutes.put('/files/:id/content', async (c) => {
  const actor = c.get('actor')
  await checkFeature(c.env, actor, 'files')
  if (actor.role === 'viewer' || !actor.scopes.includes('work:write')) throw unavailable()
  const f = await file(c.env, actor, c.req.param('id'), true, 'pending')
  if (c.req.header('content-type')?.split(';')[0].trim().toLowerCase() !== f.mime) throw invalid()
  const bytes = await bytesOf(c.req.raw.body, f.size)
  if (!matchesType(bytes, f.mime) || (await sha256(bytes.buffer)) !== f.sha256) throw invalid()
  // Competing uploads must never overwrite the blob already accepted in the database.
  const access = fileAccess(actor, f.kind, true)
  const key = actor.orgId + '/files/' + crypto.randomUUID()
  await c.env.FILES.put(key, bytes.buffer)
  try {
    await mutate(
      c.env,
      { ...actor, feature: 'files' },
      [
        c.env.DB.prepare(
          `${access.cte} UPDATE files AS f SET object_key=?,status='uploaded'
      WHERE org_id=? AND id=? AND uploader=? AND status='pending' AND expires_at>? AND ${access.sql}`,
        ).bind(...access.params, key, actor.orgId, f.id, actor.userId, new Date().toISOString()),
      ],
      'file',
      f.id,
      'files_upload',
    )
  } catch (error) {
    if (error instanceof AppError && error.code === 'VERSION_CONFLICT') await c.env.FILES.delete(key)
    throw error
  }
  return c.json({ file_ref: f.id, status: 'uploaded' })
})

export function attachment(bytes: ArrayBuffer, filename: string, mime = 'application/octet-stream') {
  return new Response(bytes, {
    headers: {
      'Content-Type': mime,
      'Cache-Control': 'private, no-store',
      'Content-Disposition': "attachment; filename*=UTF-8''" + encodeURIComponent(filename).replace(/'/g, '%27'),
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; sandbox",
    },
  })
}

// One permission check for every way of reading a stored file.
export async function fileContent(env: Env, actor: Actor, id: string) {
  await checkFeature(env, actor, 'files')
  if (!actor.scopes.includes('work:read')) throw unavailable()
  const f = await file(env, actor, id)
  const blob = await env.FILES.get(f.object_key)
  if (!blob) throw unavailable()
  const bytes = await blob.arrayBuffer()
  if ((await sha256(bytes)) !== f.sha256) throw invalid()
  return attachment(bytes, f.name)
}

fileRoutes.get('/files/:id/content', (c) => fileContent(c.env, c.get('actor'), c.req.param('id')))
