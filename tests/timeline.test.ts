import { test } from 'node:test'
import assert from 'node:assert/strict'
import { setup } from './fixtures.js'
import { invoke } from '../src/catalog.js'

test('A task window compares the deadline in the chosen zone and preserves dates when updating progress', async () => {
  const { env, owner } = await setup()
  const run = (op: string, args: object) => invoke(env, owner, op, args)
  const team = await run('teams_create', { name: 'Team' })
  const project = await run('projects_create', { name: 'Project', team_ref: team.ref })
  const args = {
    project_ref: project.ref,
    title: 'Opening',
    start_on: '2027-01-02',
    due_at: '2027-01-01T18:00:00Z',
  }
  await assert.rejects(run('tasks_create', { ...args, timezone: 'UTC' }), { code: 'INVALID_INPUT' })
  const task = await run('tasks_create', args)
  const update = { task_ref: task.ref, expected_version: 1 }
  await assert.rejects(run('tasks_update', { ...update, due_date: '2027-01-01' }), { code: 'INVALID_INPUT' })
  await run('tasks_update', { ...update, status: 'in_progress' })
  assert.equal((await run('tasks_get', { task_ref: task.ref })).start_on, '2027-01-02')
  await run('tasks_update', { ...update, expected_version: 2, start_on: null })
  assert.equal((await run('tasks_get', { task_ref: task.ref })).start_on, null)
})
