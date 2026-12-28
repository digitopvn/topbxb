import { styles } from './styles.js'
import { headIcons } from './brand.js'
import { controller } from './controller.js'
import { views } from './views.js'
import { forms } from './forms.js'
import { personalSpace, personalStyles } from './personal-space.js'
import { business } from './business.js'
import { quickFinder } from './search.js'

import { symbols, extraSymbols, glyph, iconPaths } from './icons.js'
import { shell } from './shell.js'
import { help } from './help.js'
import { kit } from './kit.js'
import { dewee } from './dewee.js'
import { webDashboard } from './webmcp-dashboard.js'
import { webCatalogTools } from './webmcp-catalog.js'
import { webOutput } from './webmcp-output.js'
import { webReview, webReviewStyles } from './webmcp-review.js'
import { webTitles } from './webmcp-titles.js'
import { webFiles } from './webmcp-files.js'
import { webMCP } from './webmcp.js'
import { fontVersion } from './font-data.js'
import { roleNames } from '../auth/views.js'
import type { Actor } from '../shared.js'

// The page keeps the client code out of the private HTML, so a return visit downloads only the shell.
const sources = {
  'app.js': `(()=>{'use strict';\nconst iconPaths=${JSON.stringify(iconPaths)};\n${controller}\n${kit}\n${forms}\n${views}\n${business}\n${quickFinder}\n${shell}\n${personalSpace}\n${help}\n${dewee}\n${webMCP}\n${webDashboard}\n${webReview}\n${webFiles}\n${webOutput}\n${webTitles}\n${webCatalogTools}\nstart()})()`,
  'app.css': styles + webReviewStyles + personalStyles,
}
// A content version for caching. It protects nothing, so a small synchronous hash is enough.
function version(text: string) {
  let a = 0xdeadbeef,
    b = 0x41c6ce57
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i)
    a = Math.imul(a ^ code, 2654435761)
    b = Math.imul(b ^ code, 1597334677)
  }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36)
}
let assetVersion = ''
const currentVersion = () => (assetVersion ||= version(sources['app.js'] + sources['app.css']))
export function assetFile(requested: string, name: string) {
  if (!Object.hasOwn(sources, name)) return null
  return {
    body: sources[name as keyof typeof sources],
    type: name.endsWith('.js') ? 'text/javascript; charset=utf-8' : 'text/css; charset=utf-8',
    fixed: requested === currentVersion(),
  }
}
export type Start = {
  person: { name: string; organization: string; role: Actor['role']; scopes: string[]; newcomer?: boolean }
  flags: { items: { feature: string; enabled: boolean }[] }
} | null
const text = (value: string) => value.replace(/[&<>"]/g, (char) => `&#${char.charCodeAt(0)};`)
// The first paint already shows the right destinations. The controller applies the same rules on every refresh.
function firstPages({ person, flags }: NonNullable<Start>) {
  const on = (key: string) => !flags.items.some((flag) => flag.feature === key && !flag.enabled)
  const admin = ['owner', 'admin'].includes(person.role),
    reads = person.scopes.includes('work:read')
  const pages: Record<string, boolean> = {
    work:
      (reads && (on('tasks') || (on('crm') && on('customers')) || (on('campaigns') && on('projects')))) ||
      (admin && person.scopes.includes('org:admin') && on('finance')),
    projects: on('projects'),
    customers: on('customers'),
    team: on('members') || on('teams'),
    calendar: on('calendar') || (on('campaigns') && on('projects')),
    crm: on('crm') && on('customers'),
    sales: (admin || person.role === 'lead') && on('sales'),
    finance: admin && on('finance'),
    people: on('attendance') || on('payroll') || on('goals'),
    settings: true,
    guide: true,
    reminders: person.role !== 'viewer' && on('schedules'),
  }
  return (key: string) => pages[key]
}
export function workspace(locale: 'vi' | 'en', start: Start = null): string {
  const vi = locale === 'vi'
  const shown = start ? firstPages(start) : (key: string) => key === 'settings'
  const pages = vi
    ? {
        work: 'Hôm nay',
        projects: 'Dự án',
        customers: 'Khách hàng',
        team: 'Nhóm',
        calendar: 'Lịch',
        crm: 'Chăm sóc khách hàng',
        sales: 'Bán hàng',
        finance: 'Tài chính',
        people: 'Nhân sự',
        settings: 'Cài đặt',
        guide: 'Hướng dẫn',
        more: 'Mở rộng',
      }
    : {
        work: 'Today',
        projects: 'Projects',
        customers: 'Customers',
        team: 'Team',
        calendar: 'Calendar',
        crm: 'Customer care',
        sales: 'Sales',
        finance: 'Finance',
        people: 'People',
        settings: 'Settings',
        guide: 'Guide',
        more: 'More',
      }

  const navLinks = (group: typeof symbols | typeof extraSymbols) =>
    Object.keys(group)
      .map(
        (key) =>
          `<a href="#${key}" id="nav-${key}" ${shown(key) ? '' : 'hidden'}>${glyph(key)}<span>${pages[key as keyof typeof pages]}</span></a>`,
      )
      .join('')
  const finderLabel = vi ? 'Tìm nhanh' : 'Quick find'
  const switchLabel = vi ? 'Đổi công ty' : 'Switch organization'
  const loading = vi ? 'Đang tải công việc…' : 'Loading your workspace…'
  const lang = vi ? 'English' : 'Tiếng Việt'
  const account = vi ? 'Tài khoản' : 'Account'
  const helpHere = vi ? 'Hướng dẫn trang này' : 'Help with this page'
  const more = vi ? 'Nghiệp vụ' : 'Operations'
  const close = vi ? 'Đóng' : 'Close'
  return `<!doctype html><html lang="${vi ? 'vi' : 'en'}"><head>
    <meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
    <script>try{const mode=localStorage.getItem('topbxb.theme');if(mode==='light'||mode==='dark')document.documentElement.dataset.theme=mode}catch{}</script>
    ${headIcons(vi)}
    <meta name="robots" content="noindex,nofollow"><meta name="description" content="${vi ? 'Công việc, lịch hẹn và chăm sóc khách hàng của nhóm.' : 'Your team’s tasks, calendar and customer follow-ups.'}">
    <meta name="color-scheme" content="light dark"><title>TOPBXB</title>
    ${['latin-800', 'vietnamese-800', 'vietnamese-700'].map((key) => `<link rel="preload" href="/fonts/${fontVersion}/${key}.woff2" as="font" type="font/woff2" crossorigin>`).join('')}
    <link rel="stylesheet" href="/assets/${currentVersion()}/app.css">
    </head><body>
    <a class="skip" href="#main">${vi ? 'Đến nội dung chính' : 'Skip to content'}</a>
    <aside class="rail">
      <a class="brand" href="#work" aria-label="TOPBXB"><svg width="28" height="28" viewBox="0 0 30 30" aria-hidden="true"><path d="M1 1h28v7H18v21h-7V8H1zM1 12h6v12H1zm22 0h6v12h-6z"/></svg><strong>TOPBXB</strong></a>
      <a class="org" href="/organizations?manage=1" title="${switchLabel}"><span id="org-mark"></span><span class="org-copy"><strong id="company">${start ? text(start.person.organization) : vi ? 'Công ty' : 'Organization'}</strong><small id="org-role">${start ? text(roleNames[start.person.role][vi ? 0 : 1]) : ''}</small></span>${glyph('swap')}</a>
      <nav aria-label="${vi ? 'Điều hướng' : 'Navigation'}">
        <div class="nav-group nav-primary">${navLinks(symbols)}</div>
        <div class="nav-more">
          <button type="button" id="more-trigger" aria-expanded="false" aria-controls="nav-more-list">${glyph('more')}<span>${pages.more}</span></button>
          <div class="nav-group nav-more-list" id="nav-more-list"><p class="nav-label">${more}</p>${navLinks(extraSymbols)}</div>
        </div>
      </nav>
      <footer>
        <a id="rail-reminder" href="#settings" ${shown('reminders') ? '' : 'hidden'}>${glyph('bell')}<span><strong>${vi ? 'Nhắc việc riêng' : 'Private reminders'}</strong><small id="rail-reminder-state">${vi ? 'Đang tải…' : 'Loading…'}</small></span></a>
        <button type="button" id="account-link" aria-expanded="false" aria-controls="account-panel" aria-label="${account}" disabled><span id="account-avatar" class="avatar"></span><span class="account-copy"><strong id="account">${start ? text(start.person.name) : ''}</strong><small id="account-role"></small></span>${glyph('dots')}</button>
        <section id="account-panel" aria-label="${account}" hidden>
          <div class="profile"><strong id="profile-name"></strong><small id="profile-context"></small></div>
          <button type="button" id="personal-open">${glyph('person')}${vi ? 'Hồ sơ, ghi chú và tài liệu' : 'Profile, notes and documents'}</button>
          <div id="compact-appearance"></div>
          <a href="/organizations?manage=1">${glyph('building')}${switchLabel}</a>
          <a id="lang" href="?lang=${vi ? 'en' : 'vi'}" lang="${vi ? 'en' : 'vi'}">${glyph('language')}${lang}</a>
          <button type="button" id="account-help">${glyph('help')}${helpHere}</button>
          <a href="#settings">${glyph('settings')}${pages.settings}</a>
          <form method="post" action="/logout"><button>${glyph('logout')}${vi ? 'Đăng xuất' : 'Sign out'}</button></form>
        </section>
      </footer>
    </aside>
    <div class="stage">
    <header class="bar"><span class="date">${glyph('calendar')}<span id="bar-date"></span></span>
      <button type="button" id="finder-trigger" class="finder-trigger" aria-haspopup="dialog" aria-controls="finder" aria-expanded="false" aria-label="${finderLabel}: ${vi ? 'Tìm trang, việc, khách hàng…' : 'Find a page, task or customer…'}" aria-keyshortcuts="Control+K Meta+K" disabled>${glyph('search')}<span>${vi ? 'Tìm trang, việc, khách hàng…' : 'Find a page, task or customer…'}</span><kbd data-key="Ctrl K"></kbd></button>
      <button type="button" id="dewee-trigger" aria-label="${vi ? 'Hỏi Dewee' : 'Ask Dewee'}" aria-controls="dewee" aria-expanded="false" aria-keyshortcuts="Control+J Meta+J" hidden>${glyph('spark')}<span>${vi ? 'Hỏi Dewee' : 'Ask Dewee'}</span></button>
      <button type="button" id="help-trigger" aria-haspopup="dialog" aria-label="${helpHere}" title="${helpHere}">${glyph('help')}</button>
      <div id="bar-actions"></div>
    </header>
    <main id="main" tabindex="-1" aria-busy="true"><div class="skeleton" role="status"><span class="sr-only">${loading}</span><div></div><div></div><div></div><div></div><div></div><div></div></div></main>
    </div>
    <noscript>${vi ? 'Hãy bật JavaScript để quản lý công việc.' : 'Enable JavaScript to manage your work.'}</noscript>
    <dialog aria-labelledby="modal-title" aria-describedby="modal-hint problem"><form id="edit"><header class="modal-head"><div><h2 id="modal-title"></h2><p id="modal-hint"></p></div><button type="button" id="modal-close" aria-label="${close}">${glyph('close')}</button></header>
      <div id="fields"></div><p id="problem" tabindex="-1" role="alert"></p>
      <div class="actions"><div id="modal-extra"></div><button id="cancel" type="button">${vi ? 'Hủy' : 'Cancel'}</button><button class="primary" id="save"></button></div>
    </form></dialog><div id="notice" hidden><span role="status" aria-atomic="true" id="notice-text"></span><button type="button" aria-label="${close}">${glyph('close')}</button></div>
    <dialog id="finder" aria-labelledby="finder-title"><form id="finder-form"><div class="finder-heading"><div><small>${vi ? 'Điều hướng nhanh' : 'Quick navigation'}<span id="finder-org"></span></small><h2 id="finder-title">${finderLabel}</h2></div><button type="button" id="finder-close" aria-label="${vi ? 'Đóng tìm nhanh' : 'Close quick finder'}">${glyph('close')}</button></div><label class="finder-input-wrap"><span class="sr-only">${finderLabel}</span>${glyph('search')}<input id="finder-input" type="search" role="combobox" autocomplete="off" placeholder="${vi ? 'Tìm trang, công việc hoặc người…' : 'Find a page, task or person…'}" aria-controls="finder-results" aria-autocomplete="list" aria-expanded="false"><span id="finder-status" role="status" aria-live="polite" aria-atomic="true"></span></label><div id="finder-results" role="listbox" aria-label="${vi ? 'Kết quả tìm nhanh' : 'Quick finder results'}"></div><p class="finder-hint"><kbd>↑</kbd><kbd>↓</kbd> ${vi ? 'di chuyển' : 'move'} <kbd>Enter</kbd> ${vi ? 'mở' : 'open'} <kbd>Esc</kbd> ${vi ? 'đóng' : 'close'}<span class="finder-scope">${vi ? 'Chỉ hiện mục bạn được phép' : 'Only what you can access'}</span></p></form></dialog>
    <template id="unloaded"><div class="ui-empty" role="alert"><span class="ui-mark">${glyph('block')}</span><h1>${vi ? 'Chưa mở được TOPBXB' : 'TOPBXB could not open'}</h1><p>${vi ? 'Một phần của trang chưa tải xong. Kiểm tra mạng rồi tải lại.' : 'Part of the page did not load. Check your network and reload.'}</p><button type="button" class="primary" onclick="location.reload()">${vi ? 'Tải lại' : 'Reload'}</button></div></template>
    <script id="start" type="application/json">${JSON.stringify(start).replaceAll('<', '\\u003c')}</script>
    <script src="/assets/${currentVersion()}/app.js" onerror="const m=document.getElementById('main');m.innerHTML=document.getElementById('unloaded').innerHTML;m.removeAttribute('aria-busy')"></script>
    </body></html>`
}
