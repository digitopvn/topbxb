import { verifyOAuthQueryParams } from '@better-auth/oauth-provider'
import { z } from 'zod'
import { digest } from '../shared.js'
import { account } from './identity.js'
import { provider, origin, providers } from './provider.js'
import { choose, login, requestedAccess } from './views.js'
import { translate, type AuthContext } from './page.js'

// Only the hosted forms can request a session or approve an OAuth grant. Forward cookies,
// never the provider's JSON session token or raw errors, to the browser.
async function invoke(c: AuthContext, path: string, body: object, choice?: { authId: string; orgId: string }) {
  const headers = new Headers(c.req.raw.headers)
  headers.set('content-type', 'application/json')
  headers.set('accept', 'application/json')
  for (const key of ['content-length', 'sec-fetch-mode', 'authorization']) headers.delete(key)
  const req = new Request(origin(c.env) + '/api/auth/' + path, {
    headers,
    method: 'POST',
    body: JSON.stringify(body),
  })
  const res = await provider(c.env, choice).handler(req)
  const responseHeaders = res.headers as Headers & { getAll(name: 'Set-Cookie'): string[] }
  const cookies = responseHeaders.getSetCookie?.() ?? responseHeaders.getAll('Set-Cookie')
  for (const cookie of cookies) c.header('Set-Cookie', cookie, { append: true })
  const data = (await res.json().catch(() => null)) as { url?: string } | null
  return { ok: res.ok, status: res.status, next: data?.url }
}

async function social(c: AuthContext, name: string, query: string, link = false) {
  if (!Object.hasOwn(providers(c.env), name)) return c.notFound()
  const result = await invoke(c, link ? 'link-social' : 'sign-in/social', {
    provider: name,
    callbackURL: '/organizations',
    errorCallbackURL: '/login?failed=1',
    ...(query && { oauth_query: query }),
  })
  return c.redirect(result.next || '/login?failed=1', 303)
}

export async function signIn(c: AuthContext) {
  const t = translate(c)
  const query = c.req.query('sig') ? new URL(c.req.url).search.slice(1) : ''
  if (query && !(await verifyOAuthQueryParams(query, c.env.AUTH_SECRET))) return c.body(null, 400)
  if (c.req.method === 'GET')
    return login(
      c,
      undefined,
      c.req.query('failed')
        ? t('Thử lại với mã gửi qua email rồi liên kết tài khoản.', 'Try an email code, then link your account.')
        : undefined,
    )
  const body = await c.req.parseBody()
  if (typeof body.provider === 'string') return social(c, body.provider, query)
  const parsed = z.email().max(254).safeParse(String(body.email).trim().toLowerCase())
  if (!parsed.success) return login(c, undefined, t('Kiểm tra địa chỉ email.', 'Check the email address.'))
  const email = parsed.data
  if ('otp' in body) {
    const otp = String(body.otp)
    const result = await invoke(c, 'sign-in/email-otp', { email, otp, ...(query && { oauth_query: query }) })
    if (!result.ok) {
      c.status(result.status === 429 ? 429 : 400)
      return login(
        c,
        email,
        t(
          'Mã sai hoặc đã hết hạn. Thử lại hoặc xin mã mới.',
          'The code is invalid or expired. Retry or request a new code.',
        ),
      )
    }
    return c.redirect(result.next || '/organizations', 303)
  }
  // Block resends before the provider rotates the last usable code.
  const now = Date.now()
  const slot = await c.env.DB.prepare(
    `INSERT INTO otp_limits(email_hash,last_sent) VALUES(?,?)
    ON CONFLICT(email_hash) DO UPDATE SET last_sent=excluded.last_sent WHERE last_sent<=? RETURNING last_sent`,
  )
    .bind(await digest(email), now, now - 60_000)
    .first()
  if (!slot) {
    c.status(429)
    return login(c, email, t('Chờ một phút trước khi gửi lại.', 'Wait one minute before resending.'))
  }
  const result = await invoke(c, 'email-otp/send-verification-otp', { email, type: 'sign-in' })
  if (!result.ok) {
    c.status(result.status === 429 ? 429 : 503)
    return login(
      c,
      undefined,
      t('Chưa gửi được mã. Hãy thử lại sau một phút.', 'Could not send a code. Try again in one minute.'),
    )
  }
  return login(c, email)
}

export async function select(c: AuthContext) {
  const consent = c.req.path === '/consent'
  const query = new URL(c.req.url).search.slice(1)
  if (consent && !(await verifyOAuthQueryParams(query, c.env.AUTH_SECRET))) return c.body(null, 400)
  const person = await account(c.req.raw, c.env)
  if (!person) return c.redirect('/login' + (consent ? '?' + query : ''), 303)
  const { organizations, email, sessionId } = person
  const body = c.req.method === 'POST' ? await c.req.parseBody() : null
  if (!consent && body && typeof body.provider === 'string') return social(c, body.provider, '', true)
  if (!body && (consent || organizations.length !== 1 || c.req.query('manage')))
    return choose(c, email, organizations, consent ? new URLSearchParams(query) : undefined)
  const org = body ? organizations.find((o) => o.id === body.org) : organizations[0]
  if (consent) {
    const allow = body?.decision === 'allow'
    if (allow && !org) return c.body(null, 403)
    const { required, optional } = requestedAccess(new URLSearchParams(query))
    const scope = [...required, ...optional.filter((s) => body?.['grant_' + s] === 'yes')].join(' ')
    const result = await invoke(
      c,
      'oauth2/consent',
      { oauth_query: query, accept: allow, ...(allow && optional.length ? { scope } : {}) },
      org ? { authId: person.id, orgId: org.id } : undefined,
    )
    if (!result.ok || !result.next) return c.body(null, 400)
    return c.redirect(result.next, 303)
  }
  if (!org) return c.body(null, 403)
  await c.env.DB.prepare(
    `INSERT INTO auth_organizations(session_id,org_id) VALUES(?,?)
    ON CONFLICT(session_id) DO UPDATE SET org_id=excluded.org_id`,
  )
    .bind(sessionId, org.id)
    .run()
  return c.redirect('/app', 303)
}

export async function signOut(c: AuthContext) {
  const result = await invoke(c, 'sign-out', {})
  return result.ok ? c.redirect('/login', 303) : c.body(null, 400)
}
