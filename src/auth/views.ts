import { html } from 'hono/html'
import type { Context } from 'hono'
import type { Env } from '../shared.js'
import type { Organization } from './identity.js'
import { providers } from './provider.js'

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
  c.header('Referrer-Policy', 'no-referrer')
  return c.html(
    html`<!doctype html>
      <html lang="${language(c)}">
        <head>
          <meta charset="utf-8" />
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

function social(c: AuthContext, link = false) {
  const t = translate(c)
  const label = link ? t('Liên kết', 'Link') : t('Tiếp tục với', 'Continue with')
  return Object.keys(providers(c.env)).map(
    (p) =>
      html`<form method="post">
        <button class="alt" name="provider" value="${p}">${label} ${p === 'google' ? 'Google' : 'GitHub'}</button>
      </form>`,
  )
}

export function login(c: AuthContext, email?: string, error?: string) {
  const t = translate(c)
  const title = email ? t('Kiểm tra hộp thư', 'Check your inbox') : t('Đăng nhập', 'Sign in')
  return page(
    c,
    title,
    html` ${error && html`<p role="alert">${error}</p>`}
    ${
      email
        ? html`<p>${t('Nếu được mời, bạn sẽ nhận mã tại', 'If invited, you’ll receive a code at')} ${email}.</p>
            <form method="post">
              <input type="hidden" name="email" value="${email}" />
              <label
                >${t('Mã 6 chữ số', '6-digit code')}<input
                  name="otp"
                  inputmode="numeric"
                  autocomplete="one-time-code"
                  pattern="[0-9]{6}"
                  required
              /></label>
              <button>${t('Đăng nhập', 'Sign in')}</button>
            </form>
            <a href="${c.req.url}">${t('Đổi email hoặc gửi lại', 'Change email or resend')}</a>`
        : html` <p>
              ${t('Dùng địa chỉ email đã nhận lời mời.', 'Use the email address that received your invitation.')}
            </p>
            <form method="post">
              <label>Email<input name="email" type="email" autocomplete="email" required /></label>
              <button>${t('Gửi mã đăng nhập', 'Send sign-in code')}</button>
            </form>
            ${social(c)}`
    }`,
  )
}

const permissions: Record<string, [string, string]> = {
  'work:read': ['Xem công việc, khách hàng và báo cáo', 'Read work, customers and reports'],
  'work:write': ['Tạo và cập nhật công việc, khách hàng', 'Create and edit work and customers'],
  'org:admin': ['Quản lý công ty trong phạm vi quyền của bạn', 'Manage the company within your permissions'],
  'events:read': ['Xem thay đổi gần đây', 'Read recent activity'],
  offline_access: ['Duy trì kết nối khi bạn đăng xuất', 'Stay connected after you sign out'],
}

export function choose(c: AuthContext, email: string, orgs: Organization[], grant?: URLSearchParams) {
  const t = translate(c)
  const title = grant ? t('Cho phép kết nối?', 'Allow this connection?') : t('Chọn công ty', 'Choose a company')
  return page(
    c,
    title,
    html`<p>${email}</p>
      ${
        grant &&
        html`<p>
            ${t('Ứng dụng tại', 'An app at')}
            <bdi>${new URL(grant.get('redirect_uri')!).origin}</bdi>
            ${t('muốn sử dụng các quyền sau', 'requests the following permissions')}
          </p>
          <ul>
            ${grant
              .get('scope')
              ?.split(' ')
              .filter(Boolean)
              .map((s) => html`<li>${permissions[s] ? t(...permissions[s]) : s}</li>`)}
          </ul>`
      }
      <form method="post">
        ${orgs.map((o) => html`<label><input type="radio" name="org" value="${o.id}" required ${orgs.length === 1 ? 'checked' : ''} />${o.name}</label>`)}
        ${
          orgs.length
            ? html`<button name="decision" value="allow">
                ${grant ? t('Cho phép', 'Allow') : t('Tiếp tục', 'Continue')}
              </button>`
            : html`<p>
                ${t('Chưa có công ty nào. Hãy mở lại lời mời bằng đúng email.', 'No company available. Open the invitation with the email it was sent to.')}
              </p>`
        }
        ${grant && html`<button class="alt" name="decision" value="deny" formnovalidate>${t('Từ chối', 'Deny')}</button>`}
      </form>
      ${!grant && social(c, true)}
      <hr />
      <form method="post" action="/logout"><button class="alt">${t('Đăng xuất', 'Sign out')}</button></form>`,
  )
}
