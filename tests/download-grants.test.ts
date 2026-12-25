import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { setup } from './fixtures.js'
import { mcp } from '../src/mcp.js'
import { app } from '../src/app.js'
import { invoke } from '../src/catalog.js'
import { fileRoutes } from '../src/automation/file-routes.js'
import { Hono } from 'hono'
import type { Actor, Env } from '../src/shared.js'

const xlsx = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
const workbook = Buffer.from('PK\x03\x04[Content_Types].xml xl/workbook.xml')

async function upload(env: Env, actor: Actor, ref: string, bytes: Buffer, mime: string) {
  const prepared = (await invoke(env, actor, 'files_prepare_upload', {
    kind: 'project',
    ref,
    name: 'bao-gia.xlsx',
    mime,
    size: bytes.length,
    sha256: createHash('sha256').update(bytes).digest('hex'),
  })) as { file_ref: string; upload_path: string }
  const routes = new Hono<any>()
  routes.onError((error: any, c) => c.json({ code: error.code }, error.status ?? 500))
  routes.use('*', async (c, next) => {
    c.set('actor', actor)
    await next()
  })
  routes.route('/v1', fileRoutes)
  const put = await routes.request(
    prepared.upload_path,
    { method: 'PUT', headers: { 'content-type': mime }, body: new Uint8Array(bytes) },
    env,
  )
  return { status: put.status, file_ref: prepared.file_ref }
}

async function open(env: Env, actor: Actor, file_ref: string, capabilities: object) {
  const version = '2026-07-28'
  const response = await mcp(
    new Request(env.PUBLIC_URL + '/mcp', {
      method: 'POST',
      headers: {
        'MCP-Protocol-Version': version,
        'Mcp-Method': 'tools/call',
        'Mcp-Name': 'files_open',
        Accept: 'application/json, text/event-stream',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        id: 1,
        jsonrpc: '2.0',
        method: 'tools/call',
        params: {
          name: 'files_open',
          arguments: { file_ref },
          _meta: {
            'io.modelcontextprotocol/protocolVersion': version,
            'io.modelcontextprotocol/clientCapabilities': capabilities,
          },
        },
      }),
    }),
    env,
    actor,
  )
  return ((await response.json()) as any).result
}

test('A client that declares downloads gets a link that lives only as long as the access behind it', async () => {
  const { env, owner, other } = await setup()
  const team = (await invoke(env, owner, 'teams_create', { name: 'Sự kiện' })) as { ref: string }
  const project = { name: 'YEP', team_ref: team.ref }
  const { ref } = (await invoke(env, owner, 'projects_create', project)) as { ref: string }
  assert.equal((await upload(env, owner, ref, Buffer.from('PK\x03\x04 not a workbook'), xlsx)).status, 422)
  const stored = await upload(env, owner, ref, workbook, xlsx)
  assert.equal(stored.status, 200)
  await invoke(env, owner, 'files_finalize', { file_ref: stored.file_ref })

  const plain = await open(env, owner, stored.file_ref, {})
  assert.equal(plain._meta?.['io.modelcontextprotocol/files'], undefined)

  const capabilities = { extensions: { 'io.modelcontextprotocol/files': { download: {} } } }
  const result = await open(env, owner, stored.file_ref, capabilities)
  const [target] = result._meta['io.modelcontextprotocol/files'].downloads
  assert.equal(target.name, 'bao-gia.xlsx')
  assert.equal(target.credentials, 'omit')
  assert.equal(target.size, workbook.length)
  assert.equal(target.digest.value, createHash('sha256').update(workbook).digest('base64url'))
  // The link stays out of everything the model reads.
  assert.ok(!JSON.stringify([result.content, result.structuredContent]).includes(target.url))

  const got = await app.request(target.url, {}, env)
  assert.equal(got.status, 200)
  assert.deepEqual(Buffer.from(await got.arrayBuffer()), workbook)
  assert.equal((await app.request(env.PUBLIC_URL + '/downloads/' + 'a'.repeat(64), {}, env)).status, 404)

  const wrongName = { kind: 'project', ref, name: 'macro.xlsm', mime: xlsx, size: 1, sha256: 'a'.repeat(64) }
  await assert.rejects(invoke(env, owner, 'files_prepare_upload', wrongName), { code: 'INVALID_FILE' })

  // Revoking the key that asked ends its links while the person stays a member.
  await env.DB.prepare(
    "INSERT INTO api_keys(id,org_id,user_id,name,hash,scopes,expires_at) VALUES('k',?,?,'test','h','[]','2999-01-01')",
  )
    .bind(owner.orgId, owner.userId)
    .run()
  const viaKey = await open(env, { ...owner, apiKeyId: 'k' }, stored.file_ref, capabilities)
  const keyUrl = viaKey._meta['io.modelcontextprotocol/files'].downloads[0].url
  assert.equal((await app.request(keyUrl, {}, env)).status, 200)
  await env.DB.prepare("UPDATE api_keys SET revoked_at='2000-01-01' WHERE id='k'").run()
  assert.equal((await app.request(keyUrl, {}, env)).status, 404)

  // Losing membership ends the link at once.
  await env.DB.prepare('UPDATE memberships SET active=0 WHERE org_id=? AND user_id=?')
    .bind(owner.orgId, owner.userId)
    .run()
  assert.equal((await app.request(target.url, {}, env)).status, 404)
  assert.equal((await open(env, other, stored.file_ref, capabilities)).isError, true)
})
