import { html } from 'hono/html'
import type { Organization } from './identity.js'
import { providers } from './provider.js'
import { brand, languageLink, page, symbol, translate, type AuthContext } from './page.js'

const providerName = (key: string) => (key === 'google' ? 'Google' : 'GitHub')
export const initials = (name: string) => {
  const words = name.trim().split(/\s+/).filter(Boolean)
  return (words.length > 1 ? [words[0], words.at(-1)!] : words)
    .map((word) => [...word][0])
    .join('')
    .toLocaleUpperCase()
}

// Paste, autofill and the plain button already work without this. It only cleans a pasted code,
// submits once six digits are in and shows when a new code can be requested.
const codeScript = String.raw`(()=>{
const input=document.getElementById('otp'),cells=document.querySelectorAll('.code span'),resend=document.getElementById('resend')
let sent=false
function draw(){
  input.dataset.count=input.value.length
  const at=document.activeElement===input?Math.min(input.selectionStart??input.value.length,5):-1
  cells.forEach((cell,i)=>cell.classList.toggle('now',i===at))
}
function changed(){
  const digits=input.value.replace(/\D/g,'').slice(0,6)
  if(digits!==input.value)input.value=digits
  input.removeAttribute('aria-invalid');draw()
  if(digits.length===6&&!sent){sent=true;input.form.requestSubmit()}
}
input.addEventListener('paste',e=>{
  const digits=(e.clipboardData?.getData('text')||'').replace(/\D/g,'').slice(0,6)
  if(!digits)return
  e.preventDefault();input.value=digits;changed()
})
input.addEventListener('input',e=>{if(!e.isComposing)changed()})
for(const name of ['focus','blur','keyup','click'])input.addEventListener(name,draw)
addEventListener('pageshow',()=>{sent=false})
if(input.value)input.select()
draw()
const label=resend.textContent.trim(),live=document.getElementById('resend-state')
const until=Date.now()+Number(resend.dataset.wait)*1000
let timer
function tick(){
  const left=Math.max(0,Math.ceil((until-Date.now())/1000))
  resend.disabled=left>0
  resend.textContent=left?resend.dataset.later+' '+Math.floor(left/60)+':'+String(left%60).padStart(2,'0'):label
  if(!left){clearInterval(timer);live.textContent=resend.dataset.ready}
}
if(until>Date.now()){timer=setInterval(tick,1000);tick()}
})()`

function pitch(c: AuthContext) {
  const t = translate(c)
  return html`<aside class="pitch">
    ${brand}
    <p class="claim">${t('Việc của cả nhóm, rõ ràng mỗi sáng.', 'Your team’s work, clear every morning.')}</p>
    <p>
      ${t('Khách hàng, dự án và nhắc việc riêng trong một chỗ. Mỗi câu trả lời đi kèm bước tiếp theo.', 'Customers, projects and private reminders in one place. Every answer comes with a next step.')}
    </p>
    <div class="ask">
      <small>${t('Hỏi Dewee trong tin nhắn riêng', 'Ask Dewee in a private message')}</small>
      <strong>${t('“Dự án nào đang bị kẹt?”', '“Which project is stuck?”')}</strong>
      <p>
        ${t('Dewee trả lời theo đúng quyền của bạn trong công ty bạn chọn.', 'Dewee answers within your own permissions in the company you choose.')}
      </p>
    </div>
    <small
      >${t('Dành cho nhóm được mời · dữ liệu của mỗi công ty tách riêng', 'For invited teams · each company’s data stays separate')}</small
    >
  </aside>`
}

export type CodeStep = { email: string; otp?: string; wait: number }
function codeForm(c: AuthContext, step: CodeStep, notice: ReturnType<typeof html> | '') {
  const t = translate(c)
  const here = new URL(c.req.url)
  return html`<p>
      ${t('Nếu đã được mời, bạn sẽ nhận được mã tại', 'If you were invited, we’ll send a code to')}
      <bdi>${step.email}</bdi>.
    </p>
    <div class="sheet">
      <form method="post">
        <input type="hidden" name="email" value="${step.email}" />
        <input type="hidden" name="sent" value="${Date.now() - (60 - step.wait) * 1000}" />
        <label for="otp">${t('Mã 6 chữ số', '6-digit code')}</label>
        <div class="code">
          ${[0, 1, 2, 3, 4, 5].map((n) => html`<span style="--n:${n}"></span>`)}
          <input
            id="otp"
            name="otp"
            value="${step.otp ?? ''}"
            inputmode="numeric"
            autocomplete="one-time-code"
            pattern="[0-9]{6}"
            aria-describedby="${notice ? 'notice expiry' : 'expiry'}"
            ${step.otp ? html`aria-invalid="true"` : ''}
            required
            autofocus
          />
        </div>
        ${notice}
        <button class="primary">${t('Đăng nhập', 'Sign in')}</button>
      </form>
      <div class="resend">
        <span>${t('Chưa nhận được mã?', 'No code yet?')}</span>
        <form method="post">
          <input type="hidden" name="email" value="${step.email}" />
          <button
            class="quiet"
            id="resend"
            data-wait="${step.wait}"
            data-later="${t('Gửi lại sau', 'Resend in')}"
            data-ready="${t('Bạn có thể yêu cầu mã mới.', 'You can request a new code.')}"
          >
            ${t('Gửi lại mã', 'Resend code')}
          </button>
        </form>
        <span id="resend-state" class="sr-only" role="status"></span>
      </div>
    </div>
    <p id="expiry" class="hint">
      ${t('Mã hết hạn sau 10 phút. Không gửi mã qua tin nhắn.', 'The code expires in 10 minutes. Never share it in chat.')}
    </p>
    <div class="foot">
      <a href="${here.pathname + here.search}">${t('Dùng email khác', 'Use a different email')}</a>
    </div>`
}

function emailForm(c: AuthContext, notice: ReturnType<typeof html> | '') {
  const t = translate(c)
  const available = Object.keys(providers(c.env))
  return html`<p>
      ${
        c.req.query('sig')
          ? t(
              'Dùng email nhận lời mời để xem yêu cầu kết nối. Chúng tôi gửi mã 6 số, không cần mật khẩu.',
              'Enter the email from your invitation to review the connection request. We send a 6-digit code, no password needed.',
            )
          : t(
              'Dùng đúng email đã nhận lời mời. Chúng tôi gửi mã 6 số, không cần mật khẩu.',
              'Use the email that received your invitation. We send a 6-digit code, no password needed.',
            )
      }
    </p>
    <form method="post">
      <label for="email">${t('Email công việc', 'Work email')}</label>
      <div class="with-icon">
        ${symbol('mail')}
        <input
          id="email"
          name="email"
          type="email"
          autocomplete="email"
          placeholder="${t('ban@congty.vn', 'you@company.com')}"
          ${notice ? html`aria-describedby="notice"` : ''}
          required
          autofocus
        />
      </div>
      ${notice}
      <button class="primary">${t('Gửi mã đăng nhập', 'Send sign-in code')}</button>
    </form>
    ${
      available.length > 0 &&
      html`<div class="providers">
        <p class="divider">${t('hoặc tiếp tục với', 'or continue with')}</p>
        <form method="post">
          ${available.map((p) => html`<button name="provider" value="${p}">${providerName(p)}</button>`)}
        </form>
      </div>`
    }
    <div class="foot">
      ${languageLink(c)}
      <span>${t('Chưa có lời mời? Hỏi quản trị viên công ty bạn.', 'No invitation? Ask your company admin.')}</span>
    </div>`
}

export function login(c: AuthContext, step?: CodeStep, error?: string) {
  const t = translate(c)
  const title = step ? t('Kiểm tra hộp thư', 'Check your inbox') : t('Đăng nhập', 'Sign in')
  const notice = error ? html`<p id="notice" role="alert">${symbol('alert')}<span>${error}</span></p>` : ''
  return page(
    c,
    title,
    html`<div class="split">
      ${pitch(c)}
      <main>
        <section aria-labelledby="title">
          ${brand}
          <h1 id="title">${title}</h1>
          ${step ? codeForm(c, step, notice) : emailForm(c, notice)}
        </section>
      </main>
    </div>`,
    step && codeScript,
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

export const roleNames: Record<Organization['role'], [string, string]> = {
  owner: ['Chủ công ty', 'Owner'],
  admin: ['Quản trị viên', 'Admin'],
  lead: ['Trưởng nhóm', 'Team lead'],
  member: ['Thành viên', 'Member'],
  viewer: ['Chỉ xem', 'Viewer'],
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

export function frame(
  c: AuthContext,
  title: string,
  email: string,
  body: ReturnType<typeof html>,
  narrow = false,
) {
  return page(
    c,
    title,
    html`<main class="column${narrow ? ' narrow' : ''}" aria-labelledby="title">
      <header>
        ${brand}
        <div class="account">
          <span class="mark small" aria-hidden="true">${initials(email)}</span><span>${email}</span>
        </div>
      </header>
      ${body}
    </main>`,
  )
}

// Reveals nothing about which addresses exist behind a sign-in.
export function missing(c: AuthContext) {
  const t = translate(c)
  const title = t('Không tìm thấy trang', 'Page not found')
  c.status(404)
  return page(
    c,
    title,
    html`<main class="column narrow" aria-labelledby="title">
      <header>${brand}</header>
      <h1 id="title">${title}</h1>
      <section class="card">
        <p>
          ${t('Có thể đường dẫn đã cũ hoặc bị gõ thiếu. Dữ liệu của bạn không thay đổi.', 'The address may be outdated or incomplete. Your data is unchanged.')}
        </p>
        <a href="/app">${t('Mở không gian làm việc', 'Open your workspace')} ${symbol('arrow')}</a>
      </section>
      <div class="foot">${languageLink(c)}</div>
    </main>`,
  )
}

const signOut = (c: AuthContext) =>
  html`<div class="foot">
    <form method="post" action="/logout">
      <button class="quiet">${translate(c)('Đăng xuất', 'Sign out')}</button>
    </form>
    ${languageLink(c)}
  </div>`

function noCompany(c: AuthContext) {
  const t = translate(c)
  return html`<section class="card empty">
    <h2>${t('Bạn chưa thuộc công ty nào', 'You don’t belong to a company yet')}</h2>
    <p>
      ${t('Hãy nhờ quản trị viên mời đúng email này, rồi mở lại trang.', 'Ask an administrator to invite this exact email, then reopen this page.')}
    </p>
  </section>`
}

export function consentForm(c: AuthContext, email: string, orgs: Organization[], grant: URLSearchParams) {
  const t = translate(c)
  const title = t('Cho phép kết nối?', 'Allow this connection?')
  return frame(
    c,
    title,
    email,
    html`<h1 id="title">${title}</h1>
      <form method="post" class="consent">
        ${permissionList(c, grant)}
        ${
          orgs.length
            ? html`<fieldset>
                <legend>${t('Chọn công ty để kết nối', 'Choose a company to connect')}</legend>
                ${
                  orgs.length > 1 &&
                  html`<p class="hint">
                    ${t('Mỗi kết nối chỉ dùng được cho một công ty. Hãy chọn đúng công ty bạn vừa yêu cầu trong cuộc trò chuyện.', 'Each connection works with one company. Select the company you requested in chat.')}
                  </p>`
                }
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
                      <span class="copy"><bdi>${o.name}</bdi><small>${t(...roleNames[o.role])}</small></span>
                      <span class="chip">${symbol('check')}${t('Đã chọn', 'Selected')}</span>
                    </label>`,
                )}
              </fieldset>`
            : noCompany(c)
        }
        <div class="actions">
          <button name="decision" value="deny" formnovalidate>${t('Từ chối', 'Deny')}</button>
          ${
            orgs.length > 0 &&
            html`<button class="primary" name="decision" value="allow">
              ${t('Cho phép kết nối', 'Allow connection')}
            </button>`
          }
        </div>
      </form>
      ${
        orgs.length > 0 &&
        html`<p class="hint">
          ${t('Nếu bắt đầu từ Dewee, hãy quay lại cuộc trò chuyện riêng sau khi kết nối.', 'If you started in Dewee, return to your private chat once connected.')}
        </p>`
      }
      ${signOut(c)}`,
    true,
  )
}

export type Companies = { current: string | null; linked: string[]; people: Map<string, number> }
export function choose(c: AuthContext, email: string, orgs: Organization[], details: Companies) {
  const t = translate(c)
  const title = t('Chọn công ty để làm việc', 'Choose a company to work in')
  const linked = details.linked.map(providerName)
  const addable = Object.keys(providers(c.env)).filter((p) => !details.linked.includes(p))
  return frame(
    c,
    title,
    email,
    html`<div class="intro">
        <h1 id="title">${title}</h1>
        <p>
          ${t('Mỗi công ty có dữ liệu, quyền và nhắc việc riêng. Tab cũ của công ty khác sẽ không ghi được vào công ty vừa chọn.', 'Each company has its own data, permissions and reminders. An old tab from another company cannot write to the one you choose.')}
        </p>
      </div>
      ${
        orgs.length
          ? html`<form method="post" class="companies">
              ${orgs.map((o) => {
                const current = o.id === details.current
                const people = details.people.get(o.id) ?? 1
                return html`<button
                  class="company${current ? ' current' : ''}"
                  name="org"
                  value="${o.id}"
                  ${current ? html`aria-current="true"` : ''}
                >
                  <span class="mark" aria-hidden="true">${initials(o.name)}</span>
                  <span class="copy">
                    <strong>${o.name}</strong>
                    <small>
                      ${t(...roleNames[o.role])} · ${people} ${t('người', people === 1 ? 'person' : 'people')}
                    </small>
                  </span>
                  ${current ? html`<span class="chip">${symbol('check')}${t('Đang dùng', 'Current')}</span>` : symbol('arrow')}
                </button>`
              })}
            </form>`
          : noCompany(c)
      }
      <div class="cards">
        <section class="card">
          <h2>${t('Cách đăng nhập', 'Sign-in methods')}</h2>
          <p>
            ${t('Email và mã 6 số', 'Email and a 6-digit code')}${linked.length ? ' · ' + linked.join(', ') + t(' đã liên kết', ' linked') : ''}.
            ${addable.length > 0 && t('Liên kết thêm cho cùng tài khoản.', 'Link another method to the same account.')}
          </p>
          ${
            addable.length > 0 &&
            html`<form method="post">
              ${addable.map(
                (p) =>
                  html`<button name="provider" value="${p}">${t('Liên kết', 'Link')} ${providerName(p)}</button>`,
              )}
            </form>`
          }
        </section>
        ${
          details.current &&
          html`<section class="card">
            <h2>${t('Ứng dụng đã kết nối', 'Connected apps')}</h2>
            <p>
              ${t('Xem quyền đã cấp cho trợ lý và ứng dụng. Mỗi kết nối gắn với một công ty.', 'Review what assistants and apps may do. Each connection belongs to one company.')}
            </p>
            <a class="button" href="/connections">${t('Quản lý kết nối', 'Manage connections')}</a>
          </section>`
        }
      </div>
      ${signOut(c)}`,
  )
}
