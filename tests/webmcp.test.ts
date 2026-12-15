import test from 'node:test'
import assert from 'node:assert/strict'
import { invoke } from '../src/catalog.js'
import { webMCP } from '../src/ui/webmcp.js'
import { webOutput } from '../src/ui/webmcp-output.js'
import { setup } from './fixtures.js'

// Run the projection from the shipped page against real command results.
const { webClean, webPresent } = new Function('t', webMCP + webOutput + '\nreturn {webClean,webPresent}')(
  (_vi: string, en: string) => en,
)

test('A browser continuation tolerates a new report timestamp but refuses a changed result', async () => {
  const { owner, env } = await setup()
  const run = (name: string, input: object) => invoke(env, owner, name, input)
  const team = await run('teams_create', { name: 'Creative' })
  const project = await run('projects_create', { team_ref: team.ref, name: 'Event' })
  for (const title of ['Review layout', 'Confirm schedule', 'Print badges', 'Check stage', 'Check sound'])
    await run('tasks_create', { project_ref: project.ref, title, assignee_ref: 'me' })
  const scope = { signal: new AbortController().signal, pages: new Map() }
  const operation = { name: 'my_day', write: false }
  const read = async (continuation?: string) =>
    webPresent(
      scope,
      operation,
      {},
      await run(operation.name, {}),
      scope.pages.get(continuation),
      scope.signal,
    )
  const first = await read()
  assert.ok(first.continue_with)
  assert.ok(JSON.stringify(first).length <= 1500)
  assert.equal((await read(first.continue_with)).part, 2)
  await run('tasks_create', { project_ref: project.ref, title: 'Review run sheet', assignee_ref: 'me' })
  assert.equal((await read(first.continue_with)).error, 'RESULT_CHANGED')
})

test('Browser output retains editable record references without returning private contact or transfer details', async () => {
  const { env, owner } = await setup()
  const record = await invoke(env, owner, 'customers_create', {
    name: 'Studio',
    email: 'private@example.com',
  })
  await invoke(env, owner, 'customers_add_contact', {
    customer_ref: record.ref,
    expected_version: record.version,
    name: 'Private contact',
    email: 'contact@example.com',
  })
  const details = await invoke(env, owner, 'customers_get', { customer_ref: record.ref })
  assert.equal(details.contacts.length, 1)
  const file = await invoke(env, owner, 'files_prepare_upload', {
    kind: 'customer',
    ref: record.ref,
    name: 'contract.pdf',
    size: 50,
    mime: 'application/pdf',
    sha256: '0'.repeat(64),
  })
  assert.ok(file.upload_path)
  const projected = webClean({ details, file })
  assert.equal(projected.details.ref, record.ref)
  assert.equal(projected.details.version, details.version)
  assert.equal(projected.file.file_ref, file.file_ref)
  assert.doesNotMatch(JSON.stringify(projected), /Private contact|@example\.com|\/v1\/files|upload_path/)
})
