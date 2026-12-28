import assert from 'node:assert/strict'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
import { app } from '../src/app.js'
import { controller } from '../src/ui/controller.js'
import { forms } from '../src/ui/forms.js'
import { setup } from './fixtures.js'

test('An explicit language survives sign-in, a fresh workspace visit and sign-out', async () => {
  const { env, owner } = await setup()
  const origin = env.PUBLIC_URL
  const cookies = new Map<string, string>()
  let otp = ''
  let subject = ''
  env.EMAIL_TRANSPORT = async (_, title, body) => {
    otp = body.match(/\d{6}/)?.[0] ?? ''
    subject = title
  }
  const visit = async (path: string, form?: Record<string, string>) => {
    const cookie = [...cookies.values()].join('; ')
    const response = await app.request(
      origin + path,
      {
        headers: { origin, cookie, 'accept-language': 'en-US', 'cf-connecting-ip': '192.0.2.14' },
        method: form ? 'POST' : 'GET',
        body: form && new URLSearchParams(form),
      },
      env,
    )
    for (const value of response.headers.getSetCookie()) cookies.set(value.split('=')[0], value.split(';')[0])
    return response
  }
  assert.match(await (await visit('/login')).text(), /<html lang="en">/)
  const entry = await visit('/app?lang=vi')
  assert.equal(entry.headers.get('location'), '/organizations')
  assert.match(entry.headers.get('set-cookie')!, /Max-Age=31536000/)
  assert.match(await (await visit('/login')).text(), /<html lang="vi">/)
  const email = owner.email
  assert.equal((await visit('/login', { email })).status, 200)
  assert.ok(otp && subject.includes('đăng nhập'))
  assert.equal((await visit('/login', { email, otp })).status, 303)
  assert.equal((await visit('/organizations')).headers.get('location'), '/app')
  assert.match(await (await visit('/app')).text(), /<html lang="vi">/)
  const invalid = await visit('/app?lang=unsupported')
  assert.match(await invalid.text(), /<html lang="vi">/)
  assert.equal(invalid.headers.has('set-cookie'), false)
  assert.match(await (await visit('/app?lang=en')).text(), /<html lang="en">/)
  assert.match(await (await visit('/app')).text(), /<html lang="en">/)
  assert.match(await (await visit('/organizations?manage=1&lang=vi')).text(), /<html lang="vi">/)
  assert.equal((await visit('/logout', {})).status, 303)
  assert.match(await (await visit('/login')).text(), /<html lang="vi">/)
})

test('HTTPS preferences stay on this host and signed or non-page requests cannot replace them', async () => {
  const { env } = await setup()
  env.PUBLIC_URL = 'https://workspace.example.org'
  const get = (path: string) => app.request(env.PUBLIC_URL + path, {}, env)
  const cookie = (await get('/login?lang=en')).headers.get('set-cookie')!
  assert.match(cookie, /; Secure/)
  assert.match(cookie, /; HttpOnly/)
  assert.match(cookie, /; SameSite=Lax/)
  assert.doesNotMatch(cookie, /; Domain=/)
  for (const path of ['/login?sig=invalid&lang=vi', '/v1/tools?lang=vi', '/app.webmanifest?lang=vi']) {
    assert.equal((await get(path)).headers.has('set-cookie'), false, path)
  }
})

test('Switching language keeps the page, filters and other query parameters', () => {
  const code = controller.slice(controller.indexOf('function languageHref('), controller.indexOf('function syncLanguageLink('))
  const location = new URL('https://example.org/app?lang=en&view=mine#projects?q=Lan&state=open')
  const href = runInNewContext(code + '; languageHref("vi")', { location, URLSearchParams })
  assert.equal(href, '?lang=vi&view=mine#projects?q=Lan&state=open')
})

test('Only a complete backdrop tap cancels a dialog and respects nested, busy and unsaved forms', () => {
  const code = forms.slice(forms.indexOf('let formClean='), forms.indexOf('function fieldProblem('))
    + forms.slice(forms.indexOf('function dismissOnBackdrop('), forms.indexOf("byId('modal-close').onclick"))
  const dialog = Object.assign(new EventTarget(), {
    open: true,
    getBoundingClientRect: () => ({ left: 20, top: 10, right: 150, bottom: 160 }),
    close() { dialog.open = false },
  })
  const save = { disabled: false, hidden: false }
  const entry = { value: '' }
  const problem = { textContent: '' }
  const cancel = { focused: false, focus() { this.focused = true } }
  const field = { querySelectorAll: () => [entry] }
  let restored = false
  const form = runInNewContext(code + ';formClean=formState();({leave:fn=>formLeave=fn,closeForm})', {
    editor: undefined, FormData, fields: field, dialog, save, cancel,
    byId: () => problem, t: (_: string, en: string) => en,
  })
  const fire = (type: string, clientX = 5) => dialog.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), {
    isPrimary: true, button: 0, clientX, clientY: 30,
  }))
  const tap = () => { fire('pointerdown'); fire('click') }
  fire('pointerdown', 50)
  fire('click')
  fire('pointerdown')
  fire('click', 50)
  fire('pointerdown')
  fire('pointercancel')
  fire('click')
  assert.ok(dialog.open)
  save.disabled = true
  tap()
  assert.ok(dialog.open)
  save.disabled = false
  form.leave(() => { restored = true })
  tap()
  assert.ok(restored && dialog.open)
  form.leave(null)
  entry.value = 'Unsent subtask'
  tap()
  assert.ok(dialog.open && problem.textContent && cancel.focused)
  assert.equal(entry.value, 'Unsent subtask')
  form.closeForm()
  assert.equal(dialog.open, false)
  entry.value = ''
  dialog.open = true
  fire('pointerdown')
  assert.ok(dialog.open)
  assert.equal(fire('click'), false)
  assert.equal(dialog.open, false)
})
