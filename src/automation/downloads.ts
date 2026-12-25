import { Hono } from 'hono'
import { guard } from '../commit-policy.js'
import { digest, type Actor, type Env } from '../shared.js'
import { sha256, unavailable } from './common.js'
import { exportFile } from './csv.js'
import { attachment, fileContent } from './file-routes.js'
import { file } from './files.js'

// MCP "File Uploads and Downloads" extension. TOPBXB only returns files.
export const filesExtension = 'io.modelcontextprotocol/files'
const lifetime = 10 * 60 * 1000

export function declaresDownload(meta: unknown) {
  const capabilities = (meta as Record<string, any> | undefined)?.['io.modelcontextprotocol/clientCapabilities']
  return typeof capabilities?.extensions?.[filesExtension]?.download === 'object'
}

function base64url(hex: string) {
  const bytes = hex.match(/../g)!.map((pair) => parseInt(pair, 16))
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
}

type Connection = Pick<Actor, 'oauthId' | 'consentId' | 'apiKeyId' | 'sessionId' | 'scopes'>

async function link(env: Env, actor: Actor, kind: 'file' | 'export', ref: string) {
  const random = crypto.getRandomValues(new Uint8Array(32))
  const token = Array.from(random, (b) => b.toString(16).padStart(2, '0')).join('')
  const { oauthId, consentId, apiKeyId, sessionId, scopes } = actor
  const now = Date.now()
  await env.DB.batch([
    env.DB.prepare('DELETE FROM download_grants WHERE expires_at<?').bind(new Date(now).toISOString()),
    env.DB.prepare('INSERT INTO download_grants VALUES(?,?,?,?,?,?,?)').bind(
      await digest(token),
      actor.orgId,
      actor.userId,
      JSON.stringify({ oauthId, consentId, apiKeyId, sessionId, scopes } satisfies Connection),
      kind,
      ref,
      new Date(now + lifetime).toISOString(),
    ),
  ])
  return new URL('/downloads/' + token, env.PUBLIC_URL).href
}

// The download target for a result of files_open or exports_create.
export async function downloadTarget(env: Env, actor: Actor, tool: string, data: Record<string, any>) {
  let target
  if (tool === 'files_open') {
    const f = await file(env, actor, data.file_ref)
    const url = await link(env, actor, 'file', f.id)
    target = { name: f.name, mimeType: f.mime, size: f.size, hash: f.sha256, url }
  } else if (tool === 'exports_create') {
    const { name, bytes } = await exportFile(env, actor, data.job_ref)
    const url = await link(env, actor, 'export', data.job_ref)
    target = { name, mimeType: 'text/csv', size: bytes.byteLength, hash: await sha256(bytes), url }
  } else return undefined
  const { hash, ...rest } = target
  return { ...rest, digest: { algorithm: 'sha-256', value: base64url(hash) }, credentials: 'omit' as const }
}

export const downloadRoutes = new Hono<{ Bindings: Env }>()
downloadRoutes.get('/downloads/:token', async (c) => {
  const row = await c.env.DB.prepare(
    `SELECT g.org_id orgId,g.user_id userId,g.connection,g.kind,g.ref,m.role,u.email,u.locale
    FROM download_grants g JOIN memberships m ON m.org_id=g.org_id AND m.user_id=g.user_id AND m.active=1
    JOIN users u ON u.id=g.user_id WHERE g.hash=? AND g.expires_at>?`,
  )
    .bind(await digest(c.req.param('token')), new Date().toISOString())
    .first<Omit<Actor, 'scopes'> & { connection: string; kind: 'file' | 'export'; ref: string }>()
  if (!row) throw unavailable()
  const { connection, kind, ref, ...member } = row
  const actor: Actor = { ...member, ...(JSON.parse(connection) as Connection), traceId: crypto.randomUUID() }
  // Signing out, revoking the key or disconnecting the client also ends its links.
  try {
    await c.env.DB.batch([guard(c.env, actor), c.env.DB.prepare('DELETE FROM write_guard')])
  } catch (error) {
    if (/CHECK constraint failed/i.test(String(error))) throw unavailable()
    throw error
  }
  if (kind === 'file') return fileContent(c.env, actor, ref)
  const { name, bytes } = await exportFile(c.env, actor, ref)
  return attachment(bytes, name, 'text/csv; charset=utf-8')
})
