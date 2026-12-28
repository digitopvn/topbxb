import assert from 'node:assert/strict'
import test from 'node:test'
import { available, invoke } from '../src/catalog.js'
import type { Actor, Env } from '../src/shared.js'
import { setup } from './fixtures.js'

const first = { name: 'First event', team_name: 'Event team', confirm: true }
const again = { name: 'Another event', team_name: 'Another team', confirm: true }

async function workspace() {
  const { env, owner, member, other } = await setup()
  async function setRole(role: Actor['role']) {
    await invoke(env, owner, 'members_set_role', { member_ref: member.userId, role })
    return { ...member, role }
  }
  return { env, owner, other, lead: await setRole('lead'), setRole }
}

async function counts(env: Env, org: string) {
  return env.DB.prepare(`SELECT
    (SELECT count(*) FROM teams WHERE org_id=?1) teams,
    (SELECT count(*) FROM team_members WHERE org_id=?1) team_members,
    (SELECT count(*) FROM projects WHERE org_id=?1) projects,
    (SELECT count(*) FROM tasks WHERE org_id=?1) tasks,
    (SELECT count(*) FROM audit_events WHERE org_id=?1 AND action='projects_start') starts`)
    .bind(org).first()
}

const zero = { teams: 0, team_members: 0, projects: 0, tasks: 0, starts: 0 }
const eligible = async (env: Env, actor: Actor) => (await invoke(env, actor, 'whoami', {})).can_start_first_project
const offered = async (env: Env, actor: Actor) => (await available(env, actor)).some(([name]) => name === 'projects_start')

test('A lead can confirm their first own project and creates only their own team membership', async () => {
  const { env, owner, other, lead } = await workspace()
  const existing = await invoke(env, owner, 'teams_create', { name: 'Private team' })
  const hiddenProject = await invoke(env, owner, 'projects_create', { name: 'Hidden project', team_ref: existing.ref })
  const external = await invoke(env, other, 'teams_create', { name: first.team_name })
  await invoke(env, other, 'projects_create', { name: first.name, team_ref: external.ref })
  const customer = await invoke(env, lead, 'customers_create', { name: 'Client', owner_ref: lead.userId })
  assert.equal(await eligible(env, lead), true)
  assert.equal(await offered(env, lead), true)
  await assert.rejects(invoke(env, lead, 'projects_create', { name: 'Hidden', team_ref: existing.ref }), { code: 'NOT_FOUND' })
  await assert.rejects(invoke(env, lead, 'projects_start', { ...first, team_name: 'Private team' }), {
    code: 'VERSION_CONFLICT', details: [{ field: 'team_name' }],
  })
  assert.equal(await eligible(env, lead), true)
  const args = { ...first, template: 'event', customer_ref: customer.ref, description: 'Approved event plan' }
  const created = await invoke(env, lead, 'projects_start', args, 'first-event')
  assert.ok(created.ref)
  assert.equal(created.tasks_created, 5)
  const project = (await invoke(env, lead, 'projects_list', {})).items[0]
  assert.deepEqual([project.ref, project.name, project.team_name, project.customer_ref, project.description],
    [created.ref, first.name, first.team_name, customer.ref, args.description])
  const memberships = await env.DB.prepare('SELECT user_id FROM team_members WHERE org_id=? AND team_id=?')
    .bind(lead.orgId, project.team_ref).all()
  assert.deepEqual(memberships.results, [{ user_id: lead.userId }])
  assert.equal((await env.DB.prepare('SELECT role FROM memberships WHERE org_id=? AND user_id=?')
    .bind(lead.orgId, lead.userId).first('role')), 'lead')
  assert.equal(await eligible(env, lead), false)
  const retry = await invoke(env, lead, 'projects_start', args, 'first-event')
  assert.equal(retry.ref, created.ref)
  assert.equal(retry.replayed, true)
  await assert.rejects(invoke(env, lead, 'projects_start', { ...args, name: 'Different' }, 'first-event'), { code: 'IDEMPOTENCY_CONFLICT' })
  assert.deepEqual(await counts(env, lead.orgId), { teams: 2, team_members: 1, projects: 2, tasks: 5, starts: 1 })
  assert.deepEqual(await counts(env, other.orgId), { teams: 1, team_members: 0, projects: 1, tasks: 0, starts: 0 })
  await assert.rejects(invoke(env, lead, 'teams_create', { name: 'Unapproved team' }), { code: 'FORBIDDEN' })
  await assert.rejects(invoke(env, lead, 'teams_set_member', { team_ref: project.team_ref, member_ref: owner.userId }), { code: 'FORBIDDEN' })
  await assert.rejects(invoke(env, lead, 'projects_get', { project_ref: hiddenProject.ref }), { code: 'NOT_FOUND' })
  const task = await invoke(env, lead, 'tasks_create', { title: 'Book venue', project_ref: project.ref, assignee_ref: 'me' })
  assert.ok(task.ref)
  assert.equal(task.assignee_ref, lead.userId)
  const followUp = await invoke(env, lead, 'projects_create', { name: 'Second event', team_ref: project.team_ref })
  assert.ok(followUp.ref)
  await invoke(env, owner, 'teams_set_member', { team_ref: project.team_ref, member_ref: lead.userId, enabled: false })
  assert.equal(await eligible(env, lead), false)
  await assert.rejects(invoke(env, lead, 'projects_start', again))
  assert.deepEqual(await counts(env, lead.orgId), { teams: 2, team_members: 0, projects: 3, tasks: 6, starts: 1 })
})

test('A role, scope and explicit confirmation are required before any first-project write', async () => {
  const { env, owner, lead, setRole } = await workspace()
  for (const role of ['owner', 'admin', 'viewer', 'member'] as const) {
    const actor = role === 'owner' ? owner : await setRole(role)
    assert.equal(await eligible(env, actor), false)
    assert.equal(await offered(env, actor), false)
    await assert.rejects(invoke(env, actor, 'projects_start', first), { code: 'FORBIDDEN' })
  }
  await setRole('lead')
  const reader = { ...lead, scopes: ['work:read'] }
  assert.equal(await eligible(env, reader), false)
  assert.equal(await offered(env, reader), false)
  await assert.rejects(invoke(env, reader, 'projects_start', first), { code: 'FORBIDDEN' })
  const { confirm, ...unconfirmed } = first
  await assert.rejects(invoke(env, lead, 'projects_start', unconfirmed), { code: 'INVALID_INPUT' })
  await assert.rejects(invoke(env, lead, 'projects_start', { ...first, confirm: false }))
  await assert.rejects(invoke(env, lead, 'projects_start', { ...first, member_ref: owner.userId }), { code: 'INVALID_INPUT' })
  assert.deepEqual(await counts(env, lead.orgId), zero)
  await setRole('member')
  await assert.rejects(invoke(env, lead, 'projects_start', first))
  assert.deepEqual(await counts(env, lead.orgId), zero)
})

test('Joining an active team prevents bootstrap, and a prior project creation still prevents it after removal', async () => {
  const { env, owner, lead } = await workspace()
  const team = await invoke(env, owner, 'teams_create', { name: 'Existing team' })
  const member = { team_ref: team.ref, member_ref: lead.userId }
  await invoke(env, owner, 'teams_set_member', member)
  assert.equal(await eligible(env, lead), false)
  await assert.rejects(invoke(env, lead, 'projects_start', first))
  await invoke(env, owner, 'teams_set_member', { ...member, enabled: false })
  assert.equal(await eligible(env, lead), true)
  await invoke(env, owner, 'teams_set_member', member)
  await invoke(env, lead, 'projects_create', { name: 'My regular project', team_ref: team.ref })
  await invoke(env, owner, 'teams_set_member', { ...member, enabled: false })
  assert.equal(await eligible(env, lead), false)
  await assert.rejects(invoke(env, lead, 'projects_start', first))
  assert.deepEqual(await counts(env, lead.orgId), { ...zero, teams: 1, projects: 1 })
})

test('Disabled features and inaccessible customer references refuse bootstrap without orphaning work', async () => {
  const { env, owner, lead, other } = await workspace()
  for (const feature of ['teams', 'projects']) {
    await invoke(env, owner, 'features_set', { feature, enabled: false })
    assert.equal(await eligible(env, lead), false)
    assert.equal(await offered(env, lead), false)
    await assert.rejects(invoke(env, lead, 'projects_start', first), { code: 'FEATURE_DISABLED' })
    await invoke(env, owner, 'features_set', { feature, enabled: true })
  }
  await invoke(env, owner, 'features_set', { feature: 'tasks', enabled: false })
  await assert.rejects(invoke(env, lead, 'projects_start', { ...first, template: 'social' }), { code: 'FEATURE_DISABLED' })
  await assert.rejects(invoke(env, lead, 'projects_start', { ...first, first_task: 'Prepare brief' }), { code: 'FEATURE_DISABLED' })
  await invoke(env, owner, 'features_set', { feature: 'tasks', enabled: true })
  for (const actor of [owner, other]) {
    const customer = await invoke(env, actor, 'customers_create', { name: 'Private client', owner_ref: actor.userId })
    await assert.rejects(invoke(env, lead, 'projects_start', { ...first, customer_ref: customer.ref }), { code: 'NOT_FOUND' })
  }
  assert.deepEqual(await counts(env, lead.orgId), zero)
  const existing = await invoke(env, owner, 'teams_create', { name: first.team_name })
  await assert.rejects(invoke(env, lead, 'projects_start', { ...first, team_name: first.team_name.toUpperCase() }))
  assert.deepEqual(await counts(env, lead.orgId), { ...zero, teams: 1 })
  assert.equal(await eligible(env, lead), true)
  assert.deepEqual((await invoke(env, lead, 'teams_list', {})).items, [])
  assert.ok(existing.ref)
  assert.ok((await invoke(env, lead, 'projects_start', again)).ref)
})

test('Concurrent distinct first-project starts can commit at most one complete team and project', async () => {
  const { env, lead } = await workspace()
  const results = await Promise.allSettled([
    invoke(env, lead, 'projects_start', { ...first, template: 'event' }, 'one'),
    invoke(env, lead, 'projects_start', { ...again, template: 'social' }, 'two'),
  ])
  assert.equal(results.filter(({ status }) => status === 'fulfilled').length, 1)
  assert.equal(results.filter(({ status }) => status === 'rejected').length, 1)
  assert.deepEqual(await counts(env, lead.orgId), { teams: 1, team_members: 1, projects: 1, tasks: 5, starts: 1 })
  assert.equal(await eligible(env, lead), false)
})

test('A confirmed first task is assigned to the lead in the same initial project', async () => {
  const { env, lead } = await workspace()
  await assert.rejects(invoke(env, lead, 'projects_start', { ...first, first_task: 'Prepare brief', template: 'event' }), { code: 'INVALID_INPUT' })
  assert.deepEqual(await counts(env, lead.orgId), zero)
  const args = { ...first, first_task: 'Prepare brief' }
  const receipts = await Promise.all([
    invoke(env, lead, 'projects_start', args, 'first-task'),
    invoke(env, lead, 'projects_start', args, 'first-task'),
  ])
  const [created] = receipts.filter((result) => !result.replayed)
  assert.ok(created.ref)
  assert.equal(created.tasks_created, 1)
  assert.ok(receipts.every((result) => result.ref === created.ref))
  const tasks = (await invoke(env, lead, 'tasks_find', { project_ref: created.ref })).items
  assert.equal(tasks.length, 1)
  assert.deepEqual([tasks[0].title, tasks[0].assignee_ref], ['Prepare brief', lead.userId])
  assert.equal((await invoke(env, lead, 'projects_start', args, 'first-task')).ref, created.ref)
  assert.deepEqual(await counts(env, lead.orgId), { teams: 1, team_members: 1, projects: 1, tasks: 1, starts: 1 })
})

test('Membership in an archived empty team does not block the lead’s first own project', async () => {
  const { env, owner, lead } = await workspace()
  const team = await invoke(env, owner, 'teams_create', { name: 'Old team' })
  await invoke(env, owner, 'teams_set_member', { team_ref: team.ref, member_ref: lead.userId })
  await invoke(env, owner, 'teams_archive', { team_ref: team.ref })
  assert.equal(await eligible(env, lead), true)
  assert.ok((await invoke(env, lead, 'projects_start', first)).ref)
  assert.deepEqual(await counts(env, lead.orgId), { ...zero, teams: 2, team_members: 2, projects: 1, starts: 1 })
})
