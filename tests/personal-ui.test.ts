import assert from 'node:assert/strict'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
import { assetFile, workspace } from '../src/ui/index.js'
import { personalSpace } from '../src/ui/personal-space.js'

// Exercise the real form functions with just the host controls and transport supplied.
function personalClient(fetch: (path: string, init: RequestInit) => Promise<Response>) {
  type Control = {
    textContent: string
    lastChild?: { value: string; setAttribute: () => void }
    replaceChildren: (...children: unknown[]) => void
    focus: () => void
    append: (...children: unknown[]) => void
    setAttribute: () => void
    isConnected: boolean
    disabled?: boolean
  }
  const make = (_tag?: string, label?: string): Control => ({
    textContent: label ?? '', replaceChildren() {}, focus() {}, append() {}, setAttribute() {}, isConnected: true,
  })
  const hosts = new Map<string, Control>()
  const byId = (id: string) => {
    if (!hosts.has(id)) hosts.set(id, make())
    return hosts.get(id)!
  }
  type Submit = (values: Record<string, string>) => Promise<unknown>
  let submit: Submit
  const field = (_name: string, label: string, _type: string, value: string) => ({ ...make('label', label), lastChild: { value, setAttribute() {} } })
  const values = runInNewContext(personalSpace + ';({personalRequest,noteForm,syncPersonalProfile,showPersonalProfile})', {
    byId, fetch, field, bText: (name: string, label: string, value: string) => field(name, label, '', value),
    node: make, group: make, button: make, t: (_: string, english: string) => english,
    saveText: 'Save', openForm: (_title: string, _fields: Control[], handler: Submit) => { submit = handler },
    fieldError: (_name: string, message: string) => Error(message),
    me: { name: 'Team name' }, uiAvatar: make, uiNamed() {}, accountButton: make(),
    document: { querySelector: () => ({ content: 'test-workspace-stamp' }) }, crypto,
  })
  return { ...values, byId, submit: (form: Record<string, string>) => submit(form) }
}

test('The private account controls are served with the generated JavaScript and styles', () => {
  for (const locale of ['en', 'vi'] as const) {
    const page = workspace(locale, null)
    assert.match(page, /id="account-link"[^>]+aria-controls="account-panel"/)
    assert.match(page, /id="account-panel"[^]*<button[^>]+id="personal-open"/)
    const path = /\/assets\/([^/]+)\/app\.js/.exec(page)!
    const js = assetFile(path[1], 'app.js')!
    const css = assetFile(path[1], 'app.css')!
    assert.ok(js.fixed && css.fixed)
    assert.doesNotThrow(() => new Function(js.body))
    assert.match(js.body, /function syncProfile\([^]*?syncPersonalProfile\(\)/)
    assert.ok(js.body.includes("const personalOpen=byId('personal-open')"))
    assert.match(css.body, /\.personal-photo\{[^}]*object-fit:cover/)
    assert.match(css.body, /\.personal-card[^}]*overflow-wrap:anywhere/)
  }
})

test('An interrupted private note save keeps the same note identity and draft on retry', async () => {
  const requests: { path: string; init: RequestInit }[] = []
  const client = personalClient(async (path, init) => {
    requests.push({ path, init })
    if (requests.length === 1) throw Error('Connection lost')
    return Response.json({ version: 1 })
  })
  const results: unknown[] = []
  client.noteForm(null, (item: unknown) => results.push(item))
  const draft = { title: 'Kế hoạch', body: 'Riêng tư' }
  await assert.rejects(client.submit(draft), /Check your connection/)
  assert.deepEqual(results, [])
  await client.submit(draft)
  const [first, retry] = requests
  assert.match(first.path, /^\/v1\/personal\/notes\/[a-f0-9-]{36}$/)
  assert.equal(first.path, retry.path)
  assert.equal(first.init.body, retry.init.body)
  assert.equal(first.init.method, 'PUT')
  assert.equal(first.init.cache, 'no-store')
  assert.equal(first.init.redirect, 'error')
  assert.equal(new Headers(first.init.headers).get('x-workspace'), 'test-workspace-stamp')
  assert.deepEqual(JSON.parse(String(first.init.body)), { ...draft, archived: false, expected_version: 0 })
  assert.deepEqual(JSON.parse(JSON.stringify(results)), [{ ...draft, archived: false, id: first.path.split('/').at(-1), version: 1 }])
})

test('An older profile response cannot overwrite the account after an edited profile is saved', async () => {
  let answer!: (value: Response) => void
  const client = personalClient(() => new Promise(resolve => { answer = resolve }))
  client.syncPersonalProfile()
  client.showPersonalProfile({ display_name: 'Edited name', avatar: '', version: 2 })
  answer(Response.json({ profile: { display_name: 'Old name', avatar: '', version: 1 } }))
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(client.byId('account').textContent, 'Edited name')
  assert.equal(client.byId('profile-name').textContent, 'Edited name')
})
