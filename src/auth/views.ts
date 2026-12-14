import { html } from 'hono/html'
import type { Organization } from './identity.js'
import { providers } from './provider.js'
import { page, translate, type AuthContext } from './page.js'

function social(c: AuthContext, link = false) {
  const available = Object.keys(providers(c.env))
  if (!available.length) return
  const t = translate(c)
  const label = link ? t('Liên kết', 'Link') : t('Tiếp tục với', 'Continue with')
  return html`<div class="providers">
    <p class="divider">${link ? t('Thêm cách đăng nhập', 'Add a sign-in method') : t('hoặc', 'or')}</p>
    ${available.map(
      (p) =>
        html`<form method="post">
          <button class="alt" name="provider" value="${p}">
            ${label} ${p === 'google' ? 'Google' : 'GitHub'}
          </button>
        </form>`,
    )}
  </div>`
}

export function login(c: AuthContext, email?: string, error?: string) {
  const t = translate(c)
  const connecting = c.req.query('sig')
  const title = email ? t('Kiểm tra hộp thư', 'Check your inbox') : t('Đăng nhập', 'Sign in')
  const notice = error && html`<p id="notice" role="alert">${error}</p>`
  const description = error && html`aria-describedby="notice"`
  return page(
    c,
    title,
    email
      ? html`<p>
            ${t('Nếu đã được mời, bạn sẽ nhận được mã tại', 'If you were invited, we’ll send a code to')}
            <bdi>${email}</bdi>.
          </p>
          <form method="post">
            <input type="hidden" name="email" value="${email}" />
            <label for="otp">${t('Mã 6 chữ số', '6-digit code')}</label>
            <input
              id="otp"
              name="otp"
              inputmode="numeric"
              autocomplete="one-time-code"
              pattern="[0-9]{6}"
              aria-describedby="${error ? 'notice expiry' : 'expiry'}"
              required
            />
            ${notice}
            <p id="expiry" class="hint">
              ${t('Mã hết hạn sau 10 phút. Không gửi mã qua tin nhắn.', 'The code expires in 10 minutes. Never share it in chat.')}
            </p>
            <button>${t('Đăng nhập', 'Sign in')}</button>
          </form>
          <a class="retry" href="${c.req.url}"
            >${t('Đổi email hoặc yêu cầu mã mới', 'Change email or request a new code')}</a
          >`
      : html`<p>
            ${
              connecting
                ? t(
                    'Dùng email nhận lời mời để xem yêu cầu kết nối.',
                    'Enter the email from your invitation to review the connection request.',
                  )
                : t('Dùng địa chỉ email đã nhận lời mời.', 'Use the email address that received your invitation.')
            }
          </p>
          <form method="post">
            <label for="email">Email</label>
            <input id="email" name="email" type="email" autocomplete="email" ${description} required />
            ${notice}
            <button>${t('Gửi mã đăng nhập', 'Send sign-in code')}</button>
          </form>
          ${social(c)}`,
  )
}

const permissions: Record<string, [string, string]> = {
  'work:read': ['Xem công việc, khách hàng và báo cáo', 'Read work, customers and reports'],
  'work:write': ['Tạo và cập nhật công việc, khách hàng', 'Create and edit work and customers'],
  'org:admin': ['Quản lý công ty trong phạm vi quyền của bạn', 'Manage the company within your permissions'],
  'events:read': ['Xem thay đổi gần đây', 'Read recent activity'],
  offline_access: ['Duy trì kết nối khi bạn đăng xuất', 'Stay connected after you sign out'],
}

// The same signed request determines both the visible choices and the grant.
export function requestedAccess(grant: URLSearchParams) {
  const scopes = [...new Set((grant.get('scope') || '').split(' ').filter(Boolean))]
  const base = ['work:read', 'events:read', 'work:write', 'org:admin'].find((s) => scopes.includes(s))
  return base
    ? { required: [base], optional: scopes.filter((s) => s !== base) }
    : { required: scopes, optional: [] }
}

export function permissionName(c: AuthContext, scope: string) {
  return Object.hasOwn(permissions, scope) ? translate(c)(...permissions[scope]) : scope
}

function permissionList(c: AuthContext, grant: URLSearchParams) {
  const t = translate(c)
  const { required, optional } = requestedAccess(grant)
  const describe = (s: string) => permissionName(c, s)
  return html`<section class="request">
    <p>
      <bdi>${new URL(grant.get('redirect_uri')!).origin}</bdi>
      ${t('cần quyền sau để kết nối', 'needs the following access to connect')}
    </p>
    <ul>
      ${required.map((s) => html`<li>${describe(s)}</li>`)}
    </ul>
    ${
      optional.length > 0 &&
      html`<fieldset>
        <legend>${t('Quyền bổ sung · bạn có thể bỏ chọn', 'Optional access · choose what to allow')}</legend>
        ${optional.map(
          (s) =>
            html`<label class="choice">
              <input
                type="checkbox"
                name="grant_${s}"
                value="yes"
                ${['work:write', 'offline_access'].includes(s) ? 'checked' : ''}
              />
              <span>${describe(s)}</span>
            </label>`,
        )}
      </fieldset>`
    }
  </section>`
}

export function choose(c: AuthContext, email: string, orgs: Organization[], grant?: URLSearchParams) {
  const t = translate(c)
  const title = grant ? t('Cho phép kết nối?', 'Allow this connection?') : t('Chọn công ty', 'Choose a company')
  return page(
    c,
    title,
    html`<p><bdi>${email}</bdi></p>
      <form method="post">
        ${grant && permissionList(c, grant)}
        ${
          orgs.length
            ? html`<fieldset>
                  <legend>
                    ${grant ? t('Chọn công ty để kết nối', 'Choose a company to connect') : t('Công ty của bạn', 'Your company')}
                  </legend>
                  ${grant && orgs.length > 1 && html`<p class="choice-hint">${t('Mỗi kết nối chỉ dùng được cho một công ty. Hãy chọn đúng công ty bạn vừa yêu cầu trong cuộc trò chuyện.', 'Each connection works with one company. Select the company you requested in chat.')}</p>`}
                  ${orgs.map(
                    (o) =>
                      html`<label class="choice">
                        <input
                          type="radio"
                          name="org"
                          value="${o.id}"
                          required
                          ${orgs.length === 1 ? 'checked' : ''}
                        />
                        <bdi>${o.name}</bdi>
                        ${grant && html`<span class="selected-org">${t('Đã chọn', 'Selected')}</span>`}
                      </label>`,
                  )}
                </fieldset>
                <button name="decision" value="allow">
                  ${grant ? t('Cho phép kết nối', 'Allow connection') : t('Tiếp tục', 'Continue')}
                </button>`
            : html`<p>
                ${t('Chưa có công ty nào. Hãy mở lại lời mời bằng đúng email.', 'No company available. Open the invitation with the email it was sent to.')}
              </p>`
        }
        ${grant && html`<button class="alt" name="decision" value="deny" formnovalidate>${t('Từ chối', 'Deny')}</button>`}
      </form>
      ${
        grant &&
        orgs.length > 0 &&
        html`<p class="hint">
          ${t('Nếu bắt đầu từ Dewee, hãy quay lại cuộc trò chuyện riêng sau khi kết nối.', 'If you started in Dewee, return to your private chat once connected.')}
        </p>`
      }
      ${!grant && social(c, true)}
      <form method="post" action="/logout"><button class="quiet">${t('Đăng xuất', 'Sign out')}</button></form>`,
  )
}
