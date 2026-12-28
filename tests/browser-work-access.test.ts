import { test } from 'node:test'
import assert from 'node:assert/strict'
import { app } from '../src/app.js'
import { invoke } from '../src/catalog.js'
import type { Actor, Env } from '../src/shared.js'
import { setup } from './fixtures.js'

async function browser(env: Env, actor: Actor) {
  let otp = ''
  env.EMAIL_TRANSPORT = async (_, __, message) => {
    otp = message.match(/\d{6}/)?.[0] ?? ''
  }
  const signIn = (values: Record<string, string>) =>
    app.request(
      env.PUBLIC_URL + '/login',
      {
        method: 'POST',
        headers: { origin: env.PUBLIC_URL },
        body: new URLSearchParams(values),
      },
      env,
    )
  assert.equal((await signIn({ email: actor.email })).status, 200)
  assert.ok(otp)
  const signed = await signIn({ email: actor.email, otp })
  const cookie = signed.headers
    .getSetCookie()
    .map((c) => c.split(';')[0])
    .join('; ')
  const organizations = await app.request(env.PUBLIC_URL + '/organizations', { headers: { cookie } }, env)
  assert.equal(organizations.status, 303)
  const page = await app.request(env.PUBLIC_URL + '/app', { headers: { cookie } }, env)
  assert.equal(page.status, 200)
  const workspace = (await page.text()).match(/<meta name="workspace" content="([^"]+)"/)?.[1]
  assert.ok(workspace)
  const endpoint = env.PUBLIC_URL + '/v1/tools'
  const headers = { cookie, origin: env.PUBLIC_URL, 'x-workspace': workspace }
  async function discover() {
    const response = await app.request(endpoint, { headers: { ...headers, 'x-webmcp': 'discover' } }, env)
    assert.equal(response.status, 200)
    const stamp = response.headers.get('x-webmcp')
    assert.ok(stamp)
    const { tools } = (await response.json()) as { tools: { name: string }[] }
    return { stamp, names: tools.map(({ name }) => name) }
  }
  async function call(name: string, input: object = {}, stamp?: string) {
    const response = await app.request(
      endpoint + '/' + name,
      {
        method: 'POST',
        body: JSON.stringify(input),
        headers: {
          ...headers,
          'content-type': 'application/json',
          ...(stamp ? { 'x-webmcp': stamp } : {}),
        },
      },
      env,
    )
    return { status: response.status, body: (await response.json()) as any }
  }
  return { discover, call }
}

test('A signed browser sees live work access and can start work as soon as its lead joins a team', async () => {
  const { env, owner, member, other } = await setup()
  await invoke(env, owner, 'members_set_role', { member_ref: member.userId, role: 'lead' })
  const hidden = await invoke(env, owner, 'teams_create', { name: 'Private team' })
  const privateProject = await invoke(env, owner, 'projects_create', {
    name: 'Private project',
    team_ref: hidden.ref,
  })
  const external = await invoke(env, other, 'teams_create', { name: 'Other organization' })
  await invoke(env, other, 'projects_create', { name: 'External project', team_ref: external.ref })
  const lead = await browser(env, member)
  const { stamp, names } = await lead.discover()
  assert.ok(names.includes('projects_create') && names.includes('tasks_create'))
  assert.ok(!names.includes('teams_create'))
  const read = async (revision = stamp) => {
    const result = await lead.call('whoami', {}, revision)
    assert.equal(result.status, 200)
    const access = result.body.data.work_access
    assert.equal(access.as_of, 'live')
    assert.equal(access.role, 'lead')
    assert.equal(access.can_create_team, false)
    return access
  }
  const assertAccess = (
    access: any,
    teams: number | null,
    projects: number | null,
    start: boolean | null,
    add: boolean,
  ) => {
    assert.deepEqual(
      [access.visible_teams, access.visible_projects, access.can_create_project, access.can_create_task],
      [teams, projects, start, add],
    )
  }
  const before = await read()
  assertAccess(before, 0, 0, false, false)
  assert.ok(before.next_step)
  assert.equal(before.can_start_first_project, true)
  const rejected = await lead.call('projects_create', { name: 'Blocked', team_ref: hidden.ref }, stamp)
  assert.equal(rejected.status, 404)
  assert.equal(rejected.body.error.code, 'NOT_FOUND')
  const normal = await lead.call('whoami')
  assert.equal(normal.status, 200)
  assert.equal(normal.body.data.work_access, undefined)

  // A direct read grant does not grant authority to create tasks in that project.
  await invoke(env, owner, 'access_grant', {
    kind: 'project',
    ref: privateProject.ref,
    subject_type: 'user',
    subject_ref: member.userId,
    effect: 'allow',
    expected_version: 1,
  })
  assertAccess(await read(), 0, 1, false, false)
  const denied = await lead.call('tasks_create', { title: 'Blocked', project_ref: privateProject.ref }, stamp)
  assert.equal(denied.status, 404)
  assert.equal(denied.body.error.code, 'NOT_FOUND')

  const admin = await browser(env, owner)
  const adminStamp = (await admin.discover()).stamp
  const write = async (name: string, args: object) => {
    const result = await admin.call(name, args, adminStamp)
    assert.equal(result.status, 200, JSON.stringify(result.body))
    return result.body.data
  }
  const team = await write('teams_create', { name: 'Events' })
  await write('teams_set_member', { team_ref: team.ref, member_ref: member.userId })
  assertAccess(await read(), 1, 1, true, false)
  assert.equal((await read()).can_start_first_project, false)
  const project = await lead.call('projects_create', { name: 'Rehearsal', team_ref: team.ref }, stamp)
  assert.equal(project.status, 200, JSON.stringify(project.body))
  assert.ok(project.body.data.ref)
  assertAccess(await read(), 1, 2, true, true)
  const task = await lead.call(
    'tasks_create',
    { title: 'Check sound', project_ref: project.body.data.ref },
    stamp,
  )
  assert.equal(task.status, 200, JSON.stringify(task.body))
  assert.ok(task.body.data.ref)
  const tasks = await lead.call('tasks_find', {}, stamp)
  assert.equal(tasks.status, 200)
  assert.deepEqual(
    tasks.body.data.items.map((item: { title: string }) => item.title),
    ['Check sound'],
  )

  await write('teams_set_member', { team_ref: team.ref, member_ref: member.userId, enabled: false })
  const after = await read()
  assertAccess(after, 0, 1, false, false)
  assert.ok(after.next_step)
  assert.equal(after.can_start_first_project, false)
  assert.equal((await lead.discover()).stamp, stamp)
  const removed = await lead.call(
    'tasks_create',
    { title: 'After removal', project_ref: project.body.data.ref },
    stamp,
  )
  assert.equal(removed.status, 404)

  await write('features_set', { feature: 'projects', enabled: false })
  assert.equal((await lead.call('whoami', {}, stamp)).status, 409)
  const current = await lead.discover()
  assert.notEqual(current.stamp, stamp)
  assertAccess(await read(current.stamp), 0, null, false, false)
})
