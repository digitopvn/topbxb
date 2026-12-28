import test from 'node:test'
import assert from 'node:assert/strict'
import { invoke } from '../src/catalog.js'
import { business } from '../src/ui/business.js'
import { directorySettings } from '../src/ui/directory-settings.js'
import { webMCP } from '../src/ui/webmcp.js'
import { webCatalogTools } from '../src/ui/webmcp-catalog.js'
import { webOutput } from '../src/ui/webmcp-output.js'
import { webReview } from '../src/ui/webmcp-review.js'
import { setup } from './fixtures.js'

// Run the projection from the shipped page against real command results.
const { webClean, webPresent } = new Function('t', webMCP + webOutput + '\nreturn {webClean,webPresent}')(
  (_vi: string, en: string) => en,
)

test('Review localizes calendar days and timed deadlines without changing the instant or task version', () => {
  const dates = business.slice(business.indexOf('const vnZone='), business.indexOf('const cash='))
  const review = new Function('vi', `
    const t=(vn,en)=>vi?vn:en
    ${dates}${directorySettings}${webReview}
    return {webReviewDate,webReviewFields}
  `)
  const input = Object.freeze({
    task_ref: 'Site visit', expected_version: 1, due_date: '2026-12-28',
    timezone: 'Asia/Ho_Chi_Minh', idempotency_key: 'private',
  })
  for (const vi of [true, false]) {
    const { webReviewDate, webReviewFields } = review(vi)
    const { visible, technical } = webReviewFields('tasks_update', input)
    assert.deepEqual(visible, [['task_ref', input.task_ref], ['due_date', input.due_date], ['timezone', input.timezone]])
    assert.deepEqual(technical, [['expected_version', 1]])
    assert.equal(webReviewDate('due_date', input.due_date), vi ? '28/12/2026' : '28 Dec 2026')
    assert.equal(webReviewDate('start_on', input.due_date, 'America/New_York'), vi ? '28/12/2026' : '28 Dec 2026')
    assert.match(webReviewDate('timezone', input.timezone), vi ? /Giờ Việt Nam/ : /Vietnam time/)
    assert.equal(webReviewDate('timezone', 'Australia/Sydney'), 'Australia/Sydney')
    const instant = '2026-12-28T16:10:03.200Z'
    assert.equal(webReviewDate('due_at', instant, 'Australia/Sydney'),
      (vi ? '29/12/2026' : '29 Dec 2026') + ' · 03:10:03.200')
    assert.match(webReviewDate('due_at', instant), /23:10:03.200 · .*UTC\+7/)
    assert.equal(webReviewDate('due_at', instant, 'Bad/Zone'), undefined)
    assert.equal(webReviewDate('title', input.due_date), undefined)
    assert.equal(webReviewDate('due_date', null), undefined)
  }
})

test('A workspace change after a write withholds the receipt and warns against replay', async () => {
  const { env, owner } = await setup()
  const workspace = owner.orgId
  const session = new AbortController()
  const scope = { signal: session.signal, stamp: 1, workspace }
  const dispatch = new Function(
    'me', 'window', 'location', 'document', 'call', 't',
    webMCP + webOutput + webCatalogTools + `
      const revision=1,save={disabled:false},unsaved=()=>false
      return webDispatch
    `,
  )(
    owner, new EventTarget(), new URL(env.PUBLIC_URL),
    { querySelector: (selector: string) => selector === 'meta[name=workspace]' ? { content: workspace } : null },
    async (name: string, args: object) => {
      const result = await invoke(env, owner, name, args)
      session.abort()
      return result
    },
    (_vi: string, en: string) => en,
  )
  const create = () => dispatch(scope, { name: 'teams_create', write: true }, { name: 'Private team' })
  const sent = await create()
  assert.equal(sent.error, 'WORKSPACE_CHANGED')
  assert.equal(sent.outcome, 'unknown')
  assert.deepEqual(Object.keys(sent).sort(), ['error', 'message', 'ok', 'outcome'])
  const refused = await create()
  assert.equal(refused.error, 'WORKSPACE_CHANGED')
  assert.equal(refused.outcome, undefined)
  assert.equal((await invoke(env, owner, 'teams_list', {})).items.length, 1)
})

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
