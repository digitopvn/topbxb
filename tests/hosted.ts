import { authenticate, authRoutes } from '../src/auth/index.js'
import assert from 'node:assert/strict'
import type { Env } from '../src/shared.js'
export function client(env: Env) {
  const origin = new URL(env.PUBLIC_URL).origin
  let cookie = ''
  const send = (path: string, form?: Record<string, string>, json?: object) => {
    const headers = new Headers({ origin, cookie, 'accept-language': 'en', 'cf-connecting-ip': '192.0.2.14' })
    if (json) headers.set('content-type', 'application/json')
    const body = json ? JSON.stringify(json) : form ? new URLSearchParams(form) : undefined
    return authRoutes.request(new URL(path, origin), { method: body ? 'POST' : 'GET', headers, body }, env)
  }
  const connect = (response: Response) => {
    cookie = response.headers
      .getSetCookie()
      .map((s) => s.split(';')[0])
      .join('; ')
    assert.ok(cookie, 'Missing session cookie')
  }
  const actor = (path: string, token?: string) =>
    authenticate(
      new Request(origin + path, {
        headers: token ? { authorization: 'Bearer ' + token } : { cookie },
      }),
      env,
    )
  return { origin, send, connect, actor }
}
