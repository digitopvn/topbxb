import { html } from 'hono/html'
import type { Organization } from './identity.js'
import { providers } from './provider.js'
import { page, translate, type AuthContext } from './page.js'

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
