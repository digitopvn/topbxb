import assert from 'node:assert/strict'
import test from 'node:test'
import { Hono } from 'hono'
import { invoke, available } from '../src/catalog.js'
import { automationRoutes } from '../src/automation/index.js'
import { digest, type Actor, type Env } from '../src/shared.js'
import { setup } from './fixtures.js'

async function launch() {
  const { env, owner, member, other } = await setup()
  const run = (op: string, args: object = {}, actor: Actor = owner) => invoke(env, actor, op, args)
  const team = await run('teams_create', { name: 'Creative' })
  await run('teams_set_member', { team_ref: team.ref, member_ref: 'member' })
  const project = await run('projects_create', { team_ref: team.ref, name: 'Spring' })
  const create = (title: string, args: object = {}) =>
    run('tasks_create', { title, project_ref: project.ref, assignee_ref: 'me', ...args })
  const app = new Hono<{ Bindings: Env; Variables: { actor: Actor } }>()
  app.use('*', async (c, next) => {
    c.set('actor', owner)
    await next()
  })
  app.route('/v1', automationRoutes)
  async function upload(ref: string, name: string, version_of?: string, pending = false) {
    const body = 'Mobile layout',
      mime = 'text/plain'
    const { file_ref, upload_path } = await run('files_prepare_upload', {
      kind: 'task',
      ref,
      name,
      mime,
      sha256: await digest(body),
      size: body.length,
      version_of,
    })
    if (!pending) {
      const res = await app.request(
        upload_path,
        { method: 'PUT', headers: { 'Content-Type': mime }, body },
        env,
      )
      assert.equal(res.status, 200)
      await run('files_finalize', { file_ref })
    }
    return file_ref as string
  }
  return { env, run, owner, member, other, create, upload }
}

test('Design hands a note and the latest usable attachment to coding without closing or approving their work', async () => {
  const { run, create, member, upload, other, env } = await launch()
  const design = await create('Layout', { collaborator_refs: ['member'] })
  const hidden = await create('Internal estimate')
  const dev = await create('Landing page', { assignee_ref: 'member', depends_on: [design.ref, hidden.ref] })
  const mine = () => run('tasks_handoff', {}, member)
  assert.equal((await mine()).items[0].stage, 'waiting')
  assert.equal(
    (await run('tasks_handoff', { task_ref: design.ref })).items[0].dependents[0].assignee_name,
    'member',
  )
  const early = await upload(design.ref, 'Outdated.txt')
  const latest = await upload(design.ref, 'Mobile.txt', early)
  await upload(design.ref, 'Unpublished.txt', latest, true)
  const secret = await upload(hidden.ref, 'Confidential.txt')
  await run('files_link', { kind: 'task', ref: design.ref, file_ref: secret })
  await run('tasks_complete', { task_ref: design.ref, expected_version: 1, note: 'Use mobile first' })
  const {
    items: [row],
    count,
  } = await mine()
  assert.equal(count, 1)
  assert.equal(row.ref, dev.ref)
  assert.equal(row.stage, 'received')
  assert.equal(row.status, 'todo')
  assert.equal(row.prerequisites.length, 1)
  const [input] = row.prerequisites
  assert.equal(input.note, 'Use mobile first')
  assert.equal(input.note_version, 2)
  assert.deepEqual(input.files, [{ name: 'Mobile.txt', file_ref: latest, version: 2 }])
  assert.doesNotMatch(JSON.stringify(row), /Confidential|Internal estimate|sha256|download_path/)
  assert.equal((await run('tasks_handoff', { task_ref: design.ref })).items[0].files.length, 2)
  assert.equal((await run('tasks_handoff', {}, other)).count, 0)
  await assert.rejects(run('tasks_handoff', { task_ref: dev.ref }, other), { code: 'NOT_FOUND' })
  await run('features_set', { feature: 'files', enabled: false })
  assert.ok(!('files' in (await mine()).items[0].prerequisites[0]))
  await run('features_set', { feature: 'projects', enabled: false })
  assert.ok(!(await available(env, member)).some(([n]) => n === 'tasks_handoff'))
  await assert.rejects(mine(), { code: 'FEATURE_DISABLED' })
})

test('Visible cancellation needs clarification and access revocation removes the signal, count and cursor', async () => {
  const { run, create, member, env } = await launch()
  const source = await create('Deleted mockup', { status: 'cancelled', collaborator_refs: ['member'] })
  for (const title of ['Checkout', 'Home'])
    await create(title, { assignee_ref: 'member', depends_on: [source.ref] })
  const queue = (cursor?: string) => run('tasks_handoff', { limit: 1, cursor }, member)
  const first = await queue()
  assert.equal(first.count, 2)
  assert.equal(first.items[0].stage, 'check')
  const second = await queue(first.next_cursor)
  assert.notEqual(first.items[0].ref, second.items[0].ref)
  assert.equal(second.next_cursor, null)
  await env.DB.prepare("INSERT INTO acl_entries VALUES('first','task',?,'user','member','deny')")
    .bind(source.ref)
    .run()
  assert.equal((await queue()).count, 0)
  await assert.rejects(queue(first.next_cursor), { code: 'INVALID_CURSOR' })
  assert.equal((await run('tasks_handoff', { task_ref: 'Home' }, member)).items[0].stage, 'inspect')
  await assert.rejects(run('tasks_handoff', {}, { ...member, scopes: ['work:write'] }), { code: 'FORBIDDEN' })
})
