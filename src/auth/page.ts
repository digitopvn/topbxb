import { html, raw } from 'hono/html'
import { getCookie, setCookie } from 'hono/cookie'
import type { Context } from 'hono'
import type { Env } from '../shared.js'
import { headIcons } from '../ui/brand.js'
import { glyph } from '../ui/icons.js'
import { hostedStyles } from './hosted-styles.js'

export type AuthContext = Context<{ Bindings: Env }>
type Markup = ReturnType<typeof html>
const languageCookie = 'topbxb.lang'
const supported = (value?: string) => (value === 'vi' || value === 'en' ? value : undefined)
export const language = (c: Context, fallback: 'vi' | 'en' = 'vi') =>
  supported(c.req.query('lang')) ??
  supported(getCookie(c, languageCookie)) ??
  supported(c.req.header('accept-language')?.slice(0, 2).toLowerCase()) ??
  fallback

// Only an explicit choice on a human-facing page should change future visits.
export function rememberLanguage(c: Context) {
  const choice = supported(c.req.query('lang'))
  if (!choice || c.req.query('sig') || c.req.method !== 'GET') return
  setCookie(c, languageCookie, choice, {
    path: '/',
    httpOnly: true,
    sameSite: 'Lax',
    secure: new URL(c.env.PUBLIC_URL).protocol === 'https:',
    maxAge: 365 * 24 * 60 * 60,
  })
}
export const translate = (c: AuthContext) => (vi: string, en: string) => (language(c) === 'vi' ? vi : en)
export const symbol = (key: string) => raw(glyph(key))
export const brand = html`<div class="brand">
  <svg width="29" height="29" viewBox="0 0 30 30" aria-hidden="true">
    <path fill="currentColor" d="M1 1h28v7H18v21h-7V8H1zM1 12h6v12H1zm22 0h6v12h-6z" />
  </svg>
  TOPBXB
</div>`

// A signed authorization request covers every parameter, so its address must stay unchanged.
export function languageLink(c: AuthContext) {
  if (c.req.query('sig')) return
  const to = language(c) === 'vi' ? 'en' : 'vi'
  const url = new URL(c.req.url)
  url.searchParams.set('lang', to)
  // Only the query changes, so an address such as //elsewhere can never become the target.
  return html`<a href="${url.search}" lang="${to}">${to === 'en' ? 'English' : 'Tiếng Việt'}</a>`
}

// Pages work without scripts. An optional enhancement runs only with this response's nonce.
export function page(c: AuthContext, title: string, body: Markup, script?: string) {
  const nonce = script && crypto.randomUUID().replaceAll('-', '')
  c.header('Cache-Control', 'no-store')
  c.header(
    'Content-Security-Policy',
    "default-src 'none'; style-src 'unsafe-inline'; font-src 'self'; img-src 'self'; manifest-src 'self'; frame-ancestors 'none'; base-uri 'none'" +
      (nonce ? `; script-src 'nonce-${nonce}'` : ''),
  )
  c.header('Referrer-Policy', 'strict-origin')
  const about = translate(c)(
    'Khách hàng, dự án, lịch và nhắc việc riêng của nhóm trong một chỗ. Đăng nhập bằng email được mời.',
    'Your team’s customers, projects, calendar and private reminders in one place. Sign in with your invited email.',
  )
  return c.html(
    html`<!doctype html>
      <html lang="${language(c)}">
        <head>
          <meta charset="utf-8" />
          <meta name="referrer" content="strict-origin" />
          <meta name="viewport" content="width=device-width, initial-scale=1" />
          <meta name="color-scheme" content="light dark" />
          <meta name="robots" content="noindex,nofollow" />
          <meta name="description" content="${about}" />
          <meta property="og:type" content="website" />
          <meta property="og:site_name" content="TOPBXB" />
          <meta property="og:title" content="${title} · TOPBXB" />
          <meta property="og:description" content="${about}" />
          ${raw(headIcons(language(c) === 'vi'))}
          <link rel="alternate" type="text/plain" href="/llms.txt" title="For AI agents" />
          <title>${title} · TOPBXB</title>
          <style>
            ${raw(hostedStyles)}
          </style>
        </head>
        <body>
          ${body}
          ${
            script &&
            html`<script nonce="${nonce}">
              ${raw(script)}
            </script>`
          }
        </body>
      </html>`,
  )
}
