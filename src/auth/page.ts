import { html, raw } from 'hono/html'
import type { Context } from 'hono'
import type { Env } from '../shared.js'
import { hostedStyles } from './hosted-styles.js'

export type AuthContext = Context<{ Bindings: Env }>
export const language = (c: AuthContext) =>
  c.req.header('accept-language')?.toLowerCase().startsWith('en') ? 'en' : 'vi'
export const translate = (c: AuthContext) => (vi: string, en: string) => (language(c) === 'vi' ? vi : en)

export function page(c: AuthContext, title: string, body: ReturnType<typeof html>) {
  c.header('Cache-Control', 'no-store')
  c.header(
    'Content-Security-Policy',
    "default-src 'none'; style-src 'unsafe-inline'; font-src 'self'; frame-ancestors 'none'; base-uri 'none'",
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
          <main>
            <section
              aria-labelledby="title"
              class="${c.req.path === '/connections' ? 'connections' : 'access'}"
            >
              <div class="brand">
                <svg width="29" height="29" viewBox="0 0 30 30" aria-hidden="true">
                  <path fill="currentColor" d="M1 1h28v7H18v21h-7V8H1zM1 12h6v12H1zm22 0h6v12h-6z" />
                </svg>
                TOPBXB
              </div>
              <h1 id="title">${title}</h1>
              ${body}
            </section>
          </main>
        </body>
      </html>`,
  )
}
