import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { backup, DatabaseSync } from 'node:sqlite'
import { test } from 'node:test'
import { app } from '../src/app.js'
import { bucket, database } from '../src/local/storage.js'
import { digest, type Env } from '../src/shared.js'

const legacyMigration = '0008-export-consent.sql'
const taskInput = { task_ref: 'opening' }
const dueDate = '2030-12-21'
const fileBody = 'Tài liệu phục hồi'
const fileRef = crypto.randomUUID()
const objectKey = 'first/files/' + fileRef
const routeRef = crypto.randomUUID()
const storedCredential = randomBytes(64).toString('base64')
const receipt = crypto.randomUUID()
const config = { PUBLIC_URL: 'https://topbxb.example.invalid', AUTH_SECRET: randomBytes(32).toString('hex') }

type Task = {
  title: string
  assignee_ref: string
  due_date: string
  start_on: string | null
  version: number
}
type Schedule = {
  schedule: { paused: number }
  active: boolean
  destination: { preferred: string; effective: string; private_only: boolean }
}
type Deliveries = { deliveries: { status: string; receipt: string }[] }

function openVolume(folder: string): Env {
  return { ...config, DB: database(join(folder, 'topbxb.sqlite')), FILES: bucket(join(folder, 'files')) }
}

async function seedLegacy(folder: string, migrations: string[]) {
  mkdirSync(folder)
  const db = new DatabaseSync(join(folder, 'topbxb.sqlite'))
  try {
    db.exec('PRAGMA foreign_keys=ON; CREATE TABLE schema_migrations(name TEXT PRIMARY KEY)')
    const cutoff = migrations.indexOf(legacyMigration)
    assert.ok(cutoff >= 0 && cutoff < migrations.length - 1, 'The fixture must predate the current schema')
    for (const name of migrations.slice(0, cutoff + 1)) {
      db.exec(readFileSync(join('migrations', name), 'utf8'))
      db.prepare('INSERT INTO schema_migrations VALUES(?)').run(name)
    }
    db.exec(`
      INSERT INTO organizations(id,name) VALUES('first','First'),('second','Second');
      INSERT INTO users(id,email,name) VALUES
        ('owner','owner@example.invalid','Owner'),('other','other@example.invalid','Other');
      INSERT INTO memberships(org_id,user_id,role) VALUES('first','owner','owner'),('second','other','owner');
      INSERT INTO teams(id,org_id,name) VALUES('crew','first','Ops');
      INSERT INTO projects(id,org_id,name,team_id) VALUES('launch','first','Launch','crew');
    `)
    db.prepare(
      `INSERT INTO tasks(id,org_id,project_id,title,assignee_id,due_date)
      VALUES('opening','first','launch','Opening','owner',?)`,
    ).run(dueDate)
    db.prepare(
      `INSERT INTO files
      (id,org_id,uploader,root_id,version,name,kind,entity_id,mime,size,sha256,object_key,status,created_at,expires_at)
      VALUES(?,'first','owner',?,1,'plan.txt','task','opening','text/plain',?,?,?,'ready','2030-12-01','2030-12-02')`,
    ).run(fileRef, fileRef, Buffer.byteLength(fileBody), await digest(fileBody), objectKey)
  } finally {
    db.close()
  }
  await bucket(join(folder, 'files')).put(objectKey, fileBody)
}

async function seedAccess(env: Env, org: string, user: string) {
  const token = 'bxb_' + randomBytes(32).toString('hex')
  await env.DB.prepare(
    `INSERT INTO api_keys(id,org_id,user_id,name,hash,scopes,expires_at)
    VALUES(?,?,?,'Restore drill',?,?,?)`,
  )
    .bind(
      crypto.randomUUID(),
      org,
      user,
      await digest('v1:' + token),
      JSON.stringify(['work:read', 'work:write']),
      new Date(Date.now() + 3600_000).toISOString(),
    )
    .run()
  return token
}

async function seedReminders(db: D1Database) {
  // Model a paused private route with an existing receipt. No Gateway or mail transport is configured.
  await db.batch([
    db.prepare("INSERT INTO schedules(org_id,user_id,paused) VALUES('first','owner',1)"),
    db
      .prepare(
        `INSERT INTO private_reminder_routes(org_id,user_id,channel,ref,credential,state)
      VALUES('first','owner','discord',?,?,'paused')`,
      )
      .bind(routeRef, storedCredential),
    db
      .prepare(
        `INSERT INTO reminder_preferences(org_id,user_id,channel,binding_digest)
      VALUES('first','owner','discord',?)`,
      )
      .bind('private:' + routeRef),
    db
      .prepare(
        `INSERT INTO deliveries(id,org_id,user_id,kind,occurrence,channel,status,updated_at,receipt)
      VALUES('delivery','first','owner','brief','2030-12-01','discord','accepted','2030-12-01',?)`,
      )
      .bind(receipt),
  ])
}

async function snapshot(source: string, target: string) {
  mkdirSync(target)
  const db = new DatabaseSync(join(source, 'topbxb.sqlite'), { readOnly: true })
  try {
    await backup(db, join(target, 'topbxb.sqlite'))
  } finally {
    db.close()
  }
  cpSync(join(source, 'files'), join(target, 'files'), { recursive: true })
}

function client(env: Env, token: string) {
  function request(path: string, input?: object) {
    return app.request(
      config.PUBLIC_URL + path,
      {
        method: input ? 'POST' : 'GET',
        headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: input ? JSON.stringify(input) : undefined,
      },
      env,
    )
  }

  async function tool<T = unknown>(name: string, input = {}): Promise<T> {
    const res = await request('/v1/tools/' + name, input)
    assert.equal(res.status, 200, name)
    const { data } = (await res.json()) as { data: T }
    return data
  }
  return { request, tool }
}

async function assertCurrentSchema(env: Env, migrations: string[]) {
  const applied = await env.DB.prepare('SELECT name FROM schema_migrations ORDER BY name').all<{
    name: string
  }>()
  assert.deepEqual(
    applied.results.map((row) => row.name),
    migrations,
    'All migration files must be applied',
  )
  assert.deepEqual((await env.DB.prepare('PRAGMA foreign_key_check').all()).results, [], 'Foreign keys')
  assert.equal(
    await env.DB.prepare('PRAGMA integrity_check').first('integrity_check'),
    'ok',
    'SQLite integrity',
  )
}

test('upgrade and restore a disposable SQLite and file volume', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'topbxb-restore-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const source = join(root, 'source'),
    saved = join(root, 'snapshot'),
    target = join(root, 'restored')
  const migrations = readdirSync('migrations')
    .filter((name) => name.endsWith('.sql'))
    .sort()
  await seedLegacy(source, migrations)
  const original = openVolume(source)
  await assertCurrentSchema(original, migrations)
  const owner = await seedAccess(original, 'first', 'owner')
  const other = await seedAccess(original, 'second', 'other')
  await seedReminders(original.DB)
  await snapshot(source, saved)

  // Restore a separate volume from the backup alone, while the application is quiescent.
  cpSync(saved, target, { recursive: true })
  const restored = openVolume(target)
  await assertCurrentSchema(restored, migrations)
  const primary = client(restored, owner)
  const secondary = client(restored, other)
  const task = await primary.tool<Task>('tasks_get', taskInput)
  assert.equal(task.title, 'Opening')
  assert.equal(task.assignee_ref, 'owner')
  assert.equal(task.due_date, dueDate)
  assert.equal(task.start_on, null)
  assert.equal((await secondary.request('/v1/tools/tasks_get', taskInput)).status, 404)

  const { download_path } = await primary.tool<{ download_path: string }>('files_open', { file_ref: fileRef })
  const download = await primary.request(download_path)
  assert.equal(download.status, 200)
  assert.equal(await download.text(), fileBody)
  assert.equal((await secondary.request(download_path)).status, 404)

  const { schedule, active, destination } = await primary.tool<Schedule>('schedules_list')
  assert.equal(schedule.paused, 1)
  assert.equal(active, false)
  assert.equal(destination.preferred, 'discord')
  assert.equal(destination.effective, 'unavailable')
  assert.equal(destination.private_only, true)
  const route = await restored.DB.prepare('SELECT state,credential FROM private_reminder_routes WHERE ref=?')
    .bind(routeRef)
    .first<{ state: string; credential: string }>()
  assert.equal(route?.state, 'paused')
  assert.ok(route.credential === storedCredential, 'Private route credential bytes must survive recovery')
  const { deliveries } = await primary.tool<Deliveries>('deliveries_status')
  assert.equal(deliveries.length, 1)
  assert.equal(deliveries[0].status, 'accepted')
  assert.equal(deliveries[0].receipt, receipt)
  assert.deepEqual((await secondary.tool<Deliveries>('deliveries_status')).deliveries, [])

  const startOn = '2030-12-18'
  await primary.tool('tasks_update', { ...taskInput, expected_version: task.version, start_on: startOn })
  assert.equal((await primary.tool<Task>('tasks_get', taskInput)).start_on, startOn)
  assert.equal((await client(original, owner).tool<Task>('tasks_get', taskInput)).start_on, null)
})
