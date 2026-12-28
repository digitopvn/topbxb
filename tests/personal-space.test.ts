import { test } from 'node:test'
import assert from 'node:assert/strict'
import { app } from '../src/app.js'
import { type Actor, digest, type Env } from '../src/shared.js'
import { setup } from './fixtures.js'

async function browser(env: Env, actor: Actor) {
  const origin = env.PUBLIC_URL
  let otp = ''
  env.EMAIL_TRANSPORT = async (_, __, message) => {
    otp = message.match(/\d{6}/)?.[0] ?? ''
  }
  const form = (path: string, data: Record<string, string>, cookie = '') =>
    app.request(
      origin + path,
      { method: 'POST', headers: { origin, cookie }, body: new URLSearchParams(data) },
      env,
    )
  const email = actor.email
  assert.equal((await form('/login', { email })).status, 200)
  assert.ok(otp)
  const signed = await form('/login', { email, otp })
  const cookie = signed.headers
    .getSetCookie()
    .map((c) => c.split(';')[0])
    .join('; ')
  const select = (org: string) => form('/organizations', { org }, cookie)
  assert.equal((await select(actor.orgId)).status, 303)
  const workspace = await digest(actor.orgId + '/' + actor.userId)
  const headers = { origin, cookie, 'x-workspace': workspace }
  const request = (path = '', method = 'GET', data?: object | string, extra: Record<string, string> = {}) =>
    app.request(
      origin + '/v1/personal' + path,
      {
        method,
        headers: { ...headers, 'content-type': 'application/json', ...extra },
        body: typeof data === 'string' ? data : JSON.stringify(data),
      },
      env,
    )
  const view = async (query = '') => {
    const res = await request(query)
    assert.equal(res.status, 200)
    return (await res.json()) as {
      profile: object
      notes: { id: string; body: string; archived: boolean }[]
      documents: { id: string; archived: boolean }[]
      next: { notes: string | null; documents: string | null }
    }
  }
  const upload = (id: string, text: string, extra: Record<string, string> = {}) =>
    request('/documents/' + id, 'PUT', text, {
      'content-type': 'text/plain',
      'x-file-name': encodeURIComponent('Hồ sơ.txt'),
      'x-file-size': String(Buffer.byteLength(text)),
      ...extra,
    })
  return { request, upload, select, view, cookie, headers }
}

const avatar =
  'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAMCAgICAgMCAgIDAwMDBAYEBAQEBAgGBgUGCQgKCgkICQkKDA8MCgsOCwkJDRENDg8QEBEQCgwSExIQEw8QEBD/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AVN//2Q=='
const profile = { display_name: 'An', bio: 'Thông tin riêng', job_title: 'Biên tập', avatar }
const note = { title: 'Kế hoạch', body: 'Ghi chú riêng', archived: false }
const empty = {
  profile: { display_name: '', bio: '', job_title: '', avatar: '', version: 0 },
  notes: [],
  documents: [],
  next: { notes: null, documents: null },
}

test('Profile and notes keep private versions, recover identical retries and reject stale edits', async () => {
  const { env, member } = await setup()
  const { request, view } = await browser(env, member)
  assert.deepEqual(await view(), empty)
  const write = (fields: object) => request('/profile', 'PUT', { ...profile, expected_version: 0, ...fields })
  for (const fields of [
    { role: 'owner' },
    { email: member.email },
    { avatar: 'data:image/jpeg;base64,/9j/2Q==' },
    { avatar: 'https://example.invalid/pixel' },
    { bio: 'x'.repeat(1001) },
  ])
    assert.equal((await write(fields)).status, 422)
  assert.deepEqual(await (await write({})).json(), { version: 1 })
  assert.deepEqual(await (await write({})).json(), { version: 1 })
  assert.equal((await write({ display_name: 'Conflict' })).status, 409)
  assert.deepEqual(await (await request('/profile')).json(), { profile: { ...profile, version: 1 } })
  const id = crypto.randomUUID()
  const save = (expected_version: number, fields = {}) =>
    request('/notes/' + id, 'PUT', { ...note, expected_version, ...fields })
  assert.equal((await save(1)).status, 409)
  assert.equal((await save(0, { user_id: 'owner' })).status, 422)
  assert.deepEqual(await (await save(0)).json(), { id, version: 1 })
  assert.deepEqual(await (await save(0)).json(), { id, version: 1 })
  assert.equal((await save(1, { archived: true })).status, 200)
  assert.equal((await save(1, { body: 'Different' })).status, 409)
  assert.deepEqual((await view()).notes, [{ ...note, archived: true, id, version: 2 }])
  assert.equal((await save(2, { body: 'Đã sửa' })).status, 200)
  assert.deepEqual((await view()).notes, [{ ...note, body: 'Đã sửa', id, version: 3 }])
  assert.equal((await write({ expected_version: 1, avatar: '' })).status, 200)
  assert.deepEqual((await view()).profile, { ...profile, avatar: '', version: 2 })
  assert.equal(await env.DB.prepare('SELECT COUNT(*) AS n FROM audit_events').first('n'), 0)
})

test('An owner, bearer key, WebMCP, the shared file route and a switched company have no personal access', async () => {
  const { env, owner, member, other } = await setup()
  const me = await browser(env, member)
  const admin = await browser(env, owner)
  const id = crypto.randomUUID()
  const file = '/documents/' + id
  assert.equal((await me.request('/profile', 'PUT', { ...profile, expected_version: 0 })).status, 200)
  assert.equal((await me.request('/notes/' + id, 'PUT', { ...note, expected_version: 0 })).status, 200)
  assert.equal((await me.upload(id, 'Riêng tư')).status, 200)
  assert.deepEqual(await admin.view(), empty)
  assert.equal((await admin.request(file)).status, 404)
  assert.equal((await admin.request(file, 'PATCH', { archived: true, expected_version: 1 })).status, 404)
  assert.equal((await admin.upload(id, 'Other file')).status, 200)
  assert.equal(await (await me.request(file)).text(), 'Riêng tư')
  assert.equal(
    (await app.request(env.PUBLIC_URL + '/v1/files/' + id + '/content', { headers: me.headers }, env)).status,
    404,
  )
  const direct = env.PUBLIC_URL + '/v1/personal' + file
  assert.equal((await app.request(direct, { headers: { cookie: me.cookie } }, env)).status, 409)
  assert.equal((await me.request(file, 'GET', undefined, { 'x-webmcp': 'discover' })).status, 403)
  const token = 'bxb_' + (await digest(crypto.randomUUID()))
  await env.DB.prepare('INSERT INTO api_keys VALUES(?,?,?,?,?,?,?,NULL)')
    .bind(
      crypto.randomUUID(),
      member.orgId,
      member.userId,
      'personal-test',
      await digest('v1:' + token),
      JSON.stringify(member.scopes),
      new Date(Date.now() + 60000).toISOString(),
    )
    .run()
  assert.equal((await me.request(file, 'GET', undefined, { authorization: 'Bearer ' + token })).status, 403)
  await env.DB.prepare("INSERT INTO memberships(org_id,user_id,role) VALUES(?,?,'viewer')")
    .bind(other.orgId, member.userId)
    .run()
  assert.equal((await me.select(other.orgId)).status, 303)
  assert.equal((await me.request(file)).status, 409)
  const current = { 'x-workspace': await digest(other.orgId + '/' + member.userId) }
  assert.deepEqual(await (await me.request('', 'GET', undefined, current)).json(), empty)
  assert.equal((await me.request(file, 'GET', undefined, current)).status, 404)
})

test('Document validation, concurrent uploads, archive, rename and restore preserve the winning bytes', async () => {
  const { env, owner } = await setup()
  const { upload, request, view } = await browser(env, owner)
  const id = crypto.randomUUID()
  const path = '/documents/' + id
  const invalidHeaders: Record<string, string>[] = [
    { 'x-file-name': '../bad.txt' },
    { 'x-file-size': '1' },
    { 'x-file-size': '26214401' },
    { 'x-file-name': 'bad.pdf', 'content-type': 'application/pdf' },
    { 'x-file-name': 'bad.cmd' },
  ]
  for (const headers of invalidHeaders) assert.equal((await upload(id, 'plain', headers)).status, 422)
  const variants = ['Một', 'Hai']
  const statuses = (await Promise.all(variants.map((text) => upload(id, text)))).map((r) => r.status)
  const winner = variants[statuses.indexOf(200)]
  assert.deepEqual(statuses.sort(), [200, 409])
  assert.equal((await upload(id, winner)).status, 200)
  const response = await request(path)
  assert.equal(await response.text(), winner)
  assert.match(response.headers.get('content-disposition')!, /^attachment;/)
  assert.match(response.headers.get('cache-control')!, /no-store/)
  const patch = (expected_version: number, archived: boolean, name?: string) =>
    request(path, 'PATCH', { expected_version, archived, name })
  assert.equal((await patch(1, true, 'Bad.exe')).status, 422)
  assert.equal((await patch(1, true, 'Mới.txt')).status, 200)
  assert.equal((await patch(1, false)).status, 409)
  assert.equal((await patch(2, false)).status, 200)
  assert.deepEqual((await view()).documents, [
    { id, name: 'Mới.txt', mime: 'text/plain', size: Buffer.byteLength(winner), version: 3, archived: false },
  ])
  assert.equal(await (await request(path)).text(), winner)
})

test('Losing membership while the object is being stored prevents the metadata commit', async () => {
  const { env, member } = await setup()
  const me = await browser(env, member)
  const put = env.FILES.put.bind(env.FILES)
  let key = ''
  env.FILES.put = (async (path: string, bytes: ArrayBuffer) => {
    key = path
    const result = await put(path, bytes)
    await env.DB.prepare('UPDATE memberships SET active=0 WHERE org_id=? AND user_id=?')
      .bind(member.orgId, member.userId)
      .run()
    return result
  }) as typeof env.FILES.put
  assert.equal((await me.upload(crypto.randomUUID(), 'Revoked')).status, 409)
  assert.ok(key)
  assert.equal(await env.FILES.get(key), null)
  assert.equal(await env.DB.prepare('SELECT COUNT(*) AS n FROM personal_documents').first('n'), 0)
  assert.equal((await me.request()).status, 401)
})

test('Personal pages bound each section and check the cursor inside its member and archive scope', async () => {
  const { env, owner, member } = await setup()
  const me = await browser(env, member)
  const admin = await browser(env, owner)
  const ids = Array.from({ length: 25 }, () => crypto.randomUUID()).sort()
  for (const id of ids) {
    assert.equal((await me.request('/notes/' + id, 'PUT', { ...note, expected_version: 0 })).status, 200)
    assert.equal((await me.upload(id, 'Nội dung')).status, 200)
  }
  // Force timestamp ties across the boundary and make the archived rows newer.
  for (const table of ['personal_notes', 'personal_documents'])
    await env.DB.prepare(
      `UPDATE ${table} SET archived=(id>=?), updated_at=CASE WHEN id>=? THEN ? ELSE ? END WHERE org_id=? AND user_id=?`,
    )
      .bind(
        ids[22],
        ids[22],
        '2026-12-28T12:00:00.000Z',
        '2026-12-28T09:00:00.000Z',
        member.orgId,
        member.userId,
      )
      .run()

  const all = await me.view()
  const active = await me.view('?archived=0')
  const archived = await me.view('?archived=1')
  const ref = (row: { id: string }) => row.id
  assert.ok(all.notes.every((n) => n.body === note.body))
  for (const section of ['notes', 'documents'] as const) {
    const other = section === 'notes' ? 'documents' : 'notes'
    assert.deepEqual(all[section].map(ref), [...ids.slice(22), ...ids.slice(0, 17)])
    assert.deepEqual(active[section].map(ref), ids.slice(0, 20))
    assert.deepEqual(archived[section].map(ref), ids.slice(22))
    assert.ok(archived[section].every((item) => item.archived))
    assert.equal(archived.next[section], null)
    const cursor = active.next[section]
    assert.ok(cursor)
    const query = '?section=' + section + '&archived=0&cursor=' + encodeURIComponent(cursor)
    const rest = await me.view(query)
    assert.deepEqual(rest[section].map(ref), ids.slice(20, 22))
    assert.deepEqual(rest[other], [])
    assert.deepEqual(rest.next, empty.next)
    assert.equal((await admin.request(query)).status, 400)
    assert.equal((await me.request(query.replace('archived=0', 'archived=1'))).status, 400)
  }
  for (const query of ['?cursor=x', '?section=notes&cursor=bad', '?section=documents&cursor='])
    assert.equal((await me.request(query)).status, 400)
  assert.equal((await me.request('?archived=all')).status, 422)
  assert.equal((await me.request('?section=profiles')).status, 422)
})
