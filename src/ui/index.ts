import { styles } from './styles.js'
import { controller } from './controller.js'
import { views } from './views.js'
import { forms } from './forms.js'
import { business } from './business.js'
import { quickFinder } from './search.js'

const symbols = {
  work: 'M3 6h2m5 0h11M3 12l2 2 3-4m2 2h11M3 19h2m5 0h11',
  projects: 'M3 6a2 2 0 0 1 2-2h5l3 3h6a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z',
  customers: 'M4 21V3h12v18M4 21h17V10h-5M8 7h4M8 11h4M8 15h4',
  team: 'M2 20v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2M9 10a3.5 3.5 0 1 1 0-7 3.5 3.5 0 1 1 0 7M16 4a3 3 0 0 1 0 6m2 3a5 5 0 0 1 4 5v2',
}
const extraSymbols = {
  calendar:
    'M6 3v3m12-3v3M4 9h16M6 5h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm3 8h.01M12 13h.01M15 13h.01M9 17h.01M12 17h.01',
  crm: 'M4 19V5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v14M4 19h16M8 7h8M8 11h5M8 15h8',
  sales: 'M4 19V5m0 14h16M8 16v-4m4 4V8m4 8v-6',
  finance: 'M5 5h14v14H5zM8 9h8M8 12h5M8 15h8',
  people: 'M4 20v-1a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v1M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z',
  settings: 'M3 6h4m4 0h10M3 17h10m4 0h4M7 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0m6 11a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
}
export function workspace(locale: 'vi' | 'en'): string {
  const vi = locale === 'vi'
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
        more: 'More',
      }
  const navLink = (key: keyof typeof pages, path: string) =>
    `<a href="#${key}" id="nav-${key}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>${pages[key]}</a>`
  const nav = Object.entries(symbols)
    .map(([key, path]) => navLink(key as keyof typeof pages, path))
    .join('')
  const extraNav = Object.entries(extraSymbols)
    .map(([key, path]) => navLink(key as keyof typeof pages, path))
    .join('')
  const moreLabel = vi ? 'Điều hướng thêm' : 'More navigation'
  const finderLabel = vi ? 'Tìm nhanh' : 'Quick find'
  const workspaceLabel = vi ? 'Không gian làm việc' : 'Workspace'
  const manageLabel = vi ? 'Quản lý' : 'Manage'
  return `<!doctype html><html lang="${vi ? 'vi' : 'en'}"><head>
    <meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
    <link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700&family=Noto+Sans:wght@400;500;600;700&display=swap">
    <link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 30 30'%3E%3Cpath fill='%23086749' d='M1 1h28v7H18v21h-7V8H1zM1 12h6v12H1zm22 0h6v12h-6z'/%3E%3C/svg%3E">
    <meta name="robots" content="noindex,nofollow"><meta name="description" content="${vi ? 'Công việc, lịch hẹn và chăm sóc khách hàng của nhóm.' : 'Your team’s tasks, calendar and customer follow-ups.'}">
    <meta name="color-scheme" content="light dark"><title>TOPBXB</title><style>${styles}</style>
    </head><body>
    <aside>
      <a class="brand" href="#work" aria-label="TOPBXB"><span class="brand-mark"><svg width="29" height="29" viewBox="0 0 30 30" aria-hidden="true"><path d="M1 1h28v7H18v21h-7V8H1zM1 12h6v12H1zm22 0h6v12h-6z"/></svg></span><span class="brand-copy"><strong>TOPBXB</strong><small>${workspaceLabel}</small></span></a>
      <a class="org" href="/organizations?manage=1" title="${vi ? 'Đổi công ty' : 'Switch organization'}"><span class="org-icon" aria-hidden="true">⌂</span><span id="company">${vi ? 'Công ty' : 'Organization'}</span><span class="org-switch" aria-hidden="true">⇅</span></a>
      <button type="button" id="finder-trigger" class="finder-trigger" aria-haspopup="dialog" aria-controls="finder" aria-expanded="false" aria-label="${finderLabel}" aria-keyshortcuts="Control+K Meta+K"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.3"/><path d="m16 16 4.5 4.5"/></svg><span>${finderLabel}</span><kbd>⌘K</kbd></button>
      <nav aria-label="${vi ? 'Điều hướng' : 'Navigation'}"><div class="nav-group nav-primary"><p class="nav-label">${workspaceLabel}</p>${nav}</div><div class="nav-group nav-secondary"><p class="nav-label">${manageLabel}</p><details class="nav-more"><summary><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h.01M12 12h.01M19 12h.01"/></svg>${pages.more}</summary><div class="nav-more-list" aria-label="${moreLabel}">${extraNav}</div></details></div></nav>
      <footer class="account-footer"><a class="account-card" id="account-link" href="#settings" aria-label="${vi ? 'Mở cài đặt tài khoản' : 'Open account settings'}"><span class="avatar account-avatar" id="account-avatar" aria-hidden="true">?</span><span class="account-copy"><strong id="account"></strong><small id="account-role">${vi ? 'Tài khoản' : 'Account'}</small></span><span class="account-chevron" aria-hidden="true">›</span></a><a id="lang" class="language-switch" href="?lang=${vi ? 'en' : 'vi'}" aria-label="${vi ? 'English' : 'Tiếng Việt'}"><span>${vi ? 'English' : 'Tiếng Việt'}</span><span class="short-lang" aria-hidden="true">${vi ? 'EN' : 'VI'}</span></a></footer>
    </aside>
    <main id="main"><div class="busy" role="status">${vi ? 'Đang tải…' : 'Loading…'}</div></main>
    <noscript>${vi ? 'Hãy bật JavaScript để quản lý công việc.' : 'Enable JavaScript to manage your work.'}</noscript>
    <dialog aria-labelledby="modal-title"><form id="edit"><h2 id="modal-title"></h2>
      <div id="fields"></div><p id="problem" role="alert"></p>
      <div class="actions"><button id="cancel" type="button">${vi ? 'Hủy' : 'Cancel'}</button><button class="primary" id="save"></button></div>
    </form></dialog><div role="status" id="notice" hidden></div>
    <dialog id="finder" aria-labelledby="finder-title"><form id="finder-form"><div class="finder-heading"><div><small>${vi ? 'Điều hướng nhanh' : 'Quick navigation'}</small><h2 id="finder-title">${finderLabel}</h2></div><button type="button" id="finder-close" aria-label="${vi ? 'Đóng tìm nhanh' : 'Close quick finder'}">×</button></div><label class="finder-input-wrap"><span class="sr-only">${finderLabel}</span><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.3"/><path d="m16 16 4.5 4.5"/></svg><input id="finder-input" type="search" role="combobox" autocomplete="off" placeholder="${vi ? 'Tìm trang, công việc hoặc người…' : 'Find a page, task or person…'}" aria-controls="finder-results" aria-autocomplete="list" aria-expanded="false"></label><div id="finder-results" role="listbox" aria-label="${vi ? 'Kết quả tìm nhanh' : 'Quick finder results'}"></div><p id="finder-status" class="sr-only" role="status" aria-live="polite" aria-atomic="true"></p><p class="finder-hint"><kbd>↑</kbd><kbd>↓</kbd> ${vi ? 'di chuyển' : 'move'} <kbd>Enter</kbd> ${vi ? 'mở' : 'open'} <kbd>Esc</kbd> ${vi ? 'đóng' : 'close'}</p></form></dialog>
    <script>(()=>{'use strict';\n${controller}\n${forms}\n${views}\n${business}\n${quickFinder}\nstart()})()</script>
    </body></html>`
}
