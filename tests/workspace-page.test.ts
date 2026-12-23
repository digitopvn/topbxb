import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { app } from '../src/app.js'
import { available, failure, invoke } from '../src/catalog.js'
import { guide } from '../src/guide.js'
import { AppError } from '../src/shared.js'
import { skill } from '../src/skill.js'
import { toolTitles } from '../src/tool-titles.js'
import { business } from '../src/ui/business.js'
import { forms } from '../src/ui/forms.js'
import { workspace } from '../src/ui/index.js'
import { setup } from './fixtures.js'

const start = {
  person: {
    name: 'Lan </script><script>alert(1)</script>',
    organization: 'Sao Mai & Co',
    role: 'member' as const,
    scopes: ['work:read', 'work:write'],
  },
  flags: { items: [{ feature: 'crm', enabled: false }] },
}
const startData = (page: string) => {
  const open = '<script id="start" type="application/json">'
  const from = page.indexOf(open) + open.length
  return JSON.parse(page.slice(from, page.indexOf('</script>', from)))
}

test('The workspace page starts with safe data and only the pages this person may open', () => {
  const page = workspace('vi', start)
  assert.ok(!page.includes('<script>alert'))
  assert.equal(startData(page).person.name, start.person.name)
  const hidden = ['work', 'customers', 'crm', 'sales', 'finance'].filter((key) =>
    page.includes(`id="nav-${key}" hidden`),
  )
  assert.deepEqual(hidden, ['crm', 'sales', 'finance'])
  // Without an answer the page still opens and asks again from the browser.
  assert.equal(startData(workspace('en', null)), null)
})

test('Client files keep a long cache only under the version the page asks for', async () => {
  const { env } = await setup()
  const get = (path: string) => app.request(env.PUBLIC_URL + path, {}, env)
  const path = workspace('vi', null).match(/\/assets\/[a-z0-9]+\/app\.js/)![0]
  const current = await get(path)
  assert.equal(current.status, 200)
  assert.match(current.headers.get('cache-control')!, /immutable/)
  const older = await get('/assets/older/app.css')
  assert.equal(older.status, 200)
  assert.equal(older.headers.get('cache-control'), 'private, no-store')
  assert.equal((await get('/assets/older/other.js')).status, 404)
  const manifest = (await (await get('/app.webmanifest')).json()) as { icons: { src: string }[] }
  assert.ok(manifest.icons.length)
  for (const icon of manifest.icons)
    assert.equal((await get(icon.src)).headers.get('content-type'), 'image/png')
})

test('An unknown address gives people a way back and agents a next step', async () => {
  const { env } = await setup()
  const get = (accept: string) =>
    app.request(env.PUBLIC_URL + '/missing', { headers: { accept, 'accept-language': 'vi' } }, env)
  const page = await get('text/html')
  assert.equal(page.status, 404)
  const body = await page.text()
  assert.ok(body.includes('Không tìm thấy trang') && body.includes('href="/app"'))
  const reply = await get('application/json')
  assert.equal(reply.status, 404)
  assert.match(((await reply.json()) as any).error.message, /llms\.txt/)
  // An API address stays JSON whatever a client accepts, and a doubled slash never links to another site.
  for (const path of ['/v1/missing', '/.well-known/missing']) {
    const answer = await app.request(env.PUBLIC_URL + path, { headers: { accept: 'text/html, */*' } }, env)
    assert.match(answer.headers.get('content-type')!, /json/, path)
  }
  const odd = await app.request(env.PUBLIC_URL + '//elsewhere.example/x', { headers: { accept: 'text/html' } }, env)
  assert.ok(!(await odd.text()).includes('href="//'))
  const denied = await app.request(env.PUBLIC_URL + '/mcp', { method: 'POST', body: '{}' }, env)
  assert.equal(denied.status, 401)
  assert.match(((await denied.json()) as any).error.next_step, /OAuth/)
})

test('Every operation has a title and a place in the guide, and an unknown phrase shows the options', async () => {
  const { env, owner, member } = await setup()
  const tools = await available(env, owner)
  const names = tools.map(([name]) => name)
  assert.deepEqual(
    names.filter((name) => !Object.hasOwn(toolTitles, name)),
    [],
  )
  const queries = [undefined, 'standup', 'handoff', 'reply']
  const listed = new Set(
    queries.flatMap((query) =>
      guide(owner, { query, limit: 30 }, tools).items.flatMap((item) => item.steps.map((step) => step.name)),
    ),
  )
  assert.deepEqual(
    names.filter((name) => !listed.has(name) && name !== 'guide_find'),
    [],
  )
  const lost = (await invoke(env, member, 'guide_find', { query: 'zzz' })) as any
  assert.deepEqual(lost.items, [])
  assert.ok(lost.available.some((item: { key: string }) => item.key === 'day'))
  assert.ok(!lost.available.some((item: { key: string }) => item.key === 'cash'))
  for (const [query, key] of [['mời người mới', 'members'], ['hạn chót', 'day'], ['kết nối telegram', 'reminders'], ['công nợ', 'cash']]) {
    const found = (await invoke(env, owner, 'guide_find', { query })) as any
    assert.equal(found.items[0].key, key, query)
  }
})

test('The published skill is the one agents receive', () => {
  assert.equal(readFileSync(new URL('../docs/agents/topbxb/SKILL.md', import.meta.url), 'utf8'), skill)
})

test('A refusal says what to do next and never invites a second copy of a write', () => {
  const step = (code: string) => (failure(new AppError(code, 'Refused')) as { next_step?: string }).next_step
  // Both codes also appear when an earlier attempt succeeded, so the record comes before a new key.
  for (const code of ['VERSION_CONFLICT', 'IDEMPOTENCY_CONFLICT'])
    assert.match(step(code)!, /earlier (attempt|request)[^]*[Rr]ead (the|that) record[^]*new (idempotency_)?key/, code)
  assert.match(step('INVALID_TIMEZONE')!, /Correct the fields/)
  assert.equal(step('SOMETHING_NEW'), undefined)
})

test('An unanswered control blocks the form, is marked and becomes visible', () => {
  const code = forms.slice(forms.indexOf('function fieldProblem('), forms.indexOf('function openForm('))
  const problem = { textContent: '', focus() {} }
  const box = (valid: boolean, group?: { open: boolean; parentElement: { closest: () => null } }) => {
    const attributes = new Map<string, string>()
    return {
      name: '',
      type: 'checkbox',
      tagName: 'INPUT',
      willValidate: true,
      validity: { valid, valueMissing: !valid },
      focused: false,
      notes: [] as string[],
      getAttribute: (key: string) => attributes.get(key) ?? null,
      hasAttribute: (key: string) => attributes.has(key),
      setAttribute: (key: string, value: string) => void attributes.set(key, value),
      removeAttribute: (key: string) => void attributes.delete(key),
      closest: (selector: string) => (selector === 'details' && group ? group : null),
      after(note: { text: string }) {
        this.notes.push(note.text)
      },
      getClientRects: () => (group && !group.open ? [] : [1]),
      focus() {
        this.focused = true
      },
      scrollIntoView() {},
    }
  }
  const check = (control: ReturnType<typeof box>) =>
    runInNewContext(`${code};formValid()`, {
      crypto,
      editor: { elements: [control] },
      formArmed: false,
      byId: () => problem,
      t: (_: string, en: string) => en,
      node: (_: string, text: string) => ({ text, remove() {} }),
    })
  const unticked = box(false)
  assert.equal(check(unticked), false)
  assert.ok(unticked.focused)
  assert.deepEqual(unticked.notes, ['Tick this box to continue.'])
  assert.equal(check(box(true)), true)
  const group = { open: false, parentElement: { closest: () => null } }
  const folded = box(false, group)
  assert.equal(check(folded), false)
  assert.ok(group.open && folded.focused)
})

test('Dates are written one way in each language', () => {
  const code = business.slice(business.indexOf('const vnZone='), business.indexOf('const cash='))
  const read = (vi: boolean) => runInNewContext(`${code};({dateText,bDay})`, { vi, Intl, Date }) as any
  const year = read(true).bDay().slice(0, 4),
    later = String(Number(year) + 1)
  assert.equal(read(true).dateText(`${year}-12-05`), '5/12')
  assert.equal(read(false).dateText(`${year}-12-05`), '5 Dec')
  assert.equal(read(true).dateText(`${later}-01-02`, { weekday: true }), `2/1/${later}`)
  assert.match(read(true).dateText(`${year}-12-05`, { weekday: true }), /^(T[2-7]|CN), 5\/12$/)
  assert.equal(read(true).dateText(`${year}-12-05T18:30:00Z`, { time: true }), '6/12 · 01:30')
  assert.equal(read(true).dateText(null), '')
})
