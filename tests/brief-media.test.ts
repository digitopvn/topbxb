import assert from 'node:assert/strict'
import test from 'node:test'
import { invoke } from '../src/catalog.js'
import { setup } from './fixtures.js'
import { client } from './hosted.js'

const clip = {
  url: 'https://media.example.test/launch.mp4',
  sha256: 'A'.repeat(64),
  name: 'launch.mp4',
  mime: 'video/mp4',
}

test('Approval covers the produced files and the handoff returns them', async () => {
  const { env, owner, member } = await setup()
  await env.DB.exec(`
    INSERT INTO teams(id,org_id,name) VALUES('a','first','Editorial');
    INSERT INTO projects(id,org_id,name,team_id) VALUES('launch','first','Launch','a'),('rival','first','Rival','a');
    INSERT INTO files(id,org_id,uploader,root_id,version,name,kind,entity_id,mime,size,sha256,status,created_at,expires_at)
      VALUES('11111111-1111-4111-8111-111111111111','first','owner','11111111-1111-4111-8111-111111111111',1,
      'other.png','project','rival','image/png',1,'${'b'.repeat(64)}','ready','2026-01-01','2030-01-01');
  `)
  const draft = {
    title: 'Launch',
    body: 'Copy',
    provider: 'zernio',
    destination: 'Brand page',
  }
  const call = (name: string, args: object) => invoke(env, owner, name, args)
  const { ref } = await call('briefs_create', {
    ...draft,
    project_ref: 'launch',
    format: 'motion_video',
  })
  const step = (action: string, expected_version: number) =>
    call('briefs_advance', {
      brief_ref: ref,
      action,
      expected_version,
      confirm: true,
    })
  await assert.rejects(step('submit', 1), { code: 'INVALID_INPUT' })
  const update = (expected_version: number, extra: object = {}) =>
    call('briefs_update', {
      ...draft,
      brief_ref: ref,
      expected_version,
      ...extra,
    })
  await assert.rejects(
    update(1, {
      media: [{ file_ref: '11111111-1111-4111-8111-111111111111' }],
    }),
    {
      code: 'INVALID_INPUT',
    },
  )
  for (const url of [
    'http://media.example.test/a.mp4',
    'https://user:pass@media.example.test/a.mp4',
    'https:/v1/files/x/content',
  ])
    await assert.rejects(update(1, { media: [{ ...clip, url }] }), {
      code: 'INVALID_INPUT',
    })
  await update(1, { media: [clip] })
  // A client that knows nothing about media edits the copy without dropping the file.
  await update(2)
  await step('submit', 3)
  const [waiting] = (await call('briefs_queue', {})).items
  assert.equal(waiting.media_count, 1)
  assert.doesNotMatch(JSON.stringify(waiting), /launch\.mp4|aaaa/)
  await assert.rejects(
    call('briefs_update', {
      ...draft,
      brief_ref: ref,
      expected_version: 4,
      media: [],
    }),
    {
      code: 'VERSION_CONFLICT',
    },
  )
  // An older worker moves the status without recording that it showed the files.
  await assert.rejects(
    env.DB.prepare("UPDATE creative_briefs SET status='approved',version=version+1 WHERE id=?")
      .bind(ref)
      .run(),
    /brief_media_unsupported/,
  )
  const { send, connect, actor } = client(env)
  let otp = ''
  env.EMAIL_TRANSPORT = async (_, __, text) => {
    otp = text.match(/\d{6}/)?.[0] ?? ''
  }
  await send('/login', { email: owner.email })
  connect(await send('/login', { email: owner.email, otp }))
  await send('/organizations')
  const person = await actor('/app')
  assert.ok(person)
  await invoke(env, person, 'briefs_advance', {
    brief_ref: ref,
    action: 'approve',
    expected_version: 4,
    confirm: true,
  })
  const { handoff } = await step('claim', 5)
  assert.equal(handoff.format, 'motion_video')
  assert.deepEqual(handoff.media, [{ ...clip, sha256: 'a'.repeat(64) }])
  assert.deepEqual((await call('briefs_resume', { brief_ref: ref })).handoff.media, handoff.media)
  await assert.rejects(invoke(env, member, 'briefs_resume', { brief_ref: ref }))
})
