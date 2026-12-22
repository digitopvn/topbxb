import { html, raw } from 'hono/html'
import type { Context } from 'hono'
import type { Env } from '../shared.js'
import { glyph } from '../ui/icons.js'
import { hostedStyles } from './hosted-styles.js'

export type AuthContext = Context<{ Bindings: Env }>
type Markup = ReturnType<typeof html>
export const language = (c: AuthContext) => {
  const chosen = c.req.query('lang') || c.req.header('accept-language')?.toLowerCase() || ''
  return chosen.startsWith('en') ? 'en' : 'vi'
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
  return html`<a href="${url.pathname + url.search}" lang="${to}">${to === 'en' ? 'English' : 'Tiếng Việt'}</a>`
}

// Pages work without scripts. An optional enhancement runs only with this response's nonce.
export function page(c: AuthContext, title: string, body: Markup, script?: string) {
  const nonce = script && crypto.randomUUID().replaceAll('-', '')
  c.header('Cache-Control', 'no-store')
  c.header(
    'Content-Security-Policy',
    "default-src 'none'; style-src 'unsafe-inline'; font-src 'self'; frame-ancestors 'none'; base-uri 'none'" +
      (nonce ? `; script-src 'nonce-${nonce}'` : ''),
  )
  c.header('Referrer-Policy', 'strict-origin')
  return c.html(
    html`<!doctype html>
      <html lang="${language(c)}">
        <head>
          <meta charset="utf-8" />
          <meta name="referrer" content="strict-origin" />
          <meta name="viewport" content="width=device-width, initial-scale=1" />
          <meta name="color-scheme" content="light dark" />
          <meta name="robots" content="noindex,nofollow" />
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
