import { html } from 'hono/html'
import type { Context } from 'hono'
import type { Env } from '../shared.js'

export type AuthContext = Context<{ Bindings: Env }>
export const language = (c: AuthContext) =>
  c.req.header('accept-language')?.toLowerCase().startsWith('en') ? 'en' : 'vi'
export const translate = (c: AuthContext) => (vi: string, en: string) => (language(c) === 'vi' ? vi : en)

export function page(c: AuthContext, title: string, body: ReturnType<typeof html>) {
  c.header('Cache-Control', 'no-store')
  c.header(
    'Content-Security-Policy',
    "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'",
  )
  c.header('Referrer-Policy', 'strict-origin')
  return c.html(
    html`<!doctype html>
      <html lang="${language(c)}">
        <head>
          <meta charset="utf-8" />
          <meta name="referrer" content="strict-origin" />
          <meta name="viewport" content="width=device-width,initial-scale=1" />
          <title>${title} · TOPBXB</title>
          <style>
            * {
              box-sizing: border-box;
            }
            body {
              margin: 0;
              background: #f1f4f2;
              color: #192e27;
              font:
                16px/1.55 system-ui,
                sans-serif;
            }
            main {
              margin: 8vh auto;
              padding: clamp(20px, 5vw, 40px);
              background: white;
              width: min(94vw, 460px);
              border: 1px solid #ccd9d0;
              border-radius: 18px;
            }
            strong,
            a {
              color: #086749;
            }
            strong {
              letter-spacing: 0.12em;
            }
            h1 {
              font-size: 1.55rem;
              line-height: 1.25;
            }
            p,
            small {
              overflow-wrap: anywhere;
            }
            input,
            button {
              display: block;
              font: inherit;
              width: 100%;
              padding: 11px 14px;
              margin: 8px 0;
              border: 1px solid #82988c;
              border-radius: 9px;
            }
            button {
              background: #086749;
              color: white;
              cursor: pointer;
              font-weight: 600;
            }
            button.alt {
              background: transparent;
              color: inherit;
            }
            label {
              display: block;
              margin: 12px 0;
            }
            input[type='radio'] {
              display: inline-block;
              width: auto;
              margin-right: 10px;
              accent-color: #086749;
            }
            :focus-visible {
              outline: 3px solid #df9820;
              outline-offset: 2px;
            }
            hr {
              border: 0;
              border-top: 1px solid #ccd9d0;
              margin: 22px 0;
            }
            @media (prefers-color-scheme: dark) {
              body {
                background: #0e1814;
                color: #e9f5ee;
              }
              main,
              input {
                background: #182720;
                color: inherit;
              }
              strong,
              a {
                color: #71e4ba;
              }
            }
          </style>
        </head>
        <body>
          <main>
            <strong>TOPBXB</strong>
            <h1>${title}</h1>
            ${body}
          </main>
        </body>
      </html>`,
  )
}
