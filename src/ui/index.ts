import { styles } from './styles.js'
import { controller } from './controller.js'
import { views } from './views.js'
import { forms } from './forms.js'
import { business } from './business.js'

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
  return `<!doctype html><html lang="${vi ? 'vi' : 'en'}"><head>
    <meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
    <link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700&family=Noto+Sans:wght@400;500;600;700&display=swap">
    <link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 30 30'%3E%3Cpath fill='%23086749' d='M1 1h28v7H18v21h-7V8H1zM1 12h6v12H1zm22 0h6v12h-6z'/%3E%3C/svg%3E">
    <meta name="robots" content="noindex,nofollow"><meta name="description" content="${vi ? 'Công việc, lịch hẹn và chăm sóc khách hàng của nhóm.' : 'Your team’s tasks, calendar and customer follow-ups.'}">
    <meta name="color-scheme" content="light dark"><title>TOPBXB</title><style>${styles}</style>
    </head><body>
    <aside>
      <a class="brand" href="#work" aria-label="TOPBXB"><svg width="29" height="29" viewBox="0 0 30 30" aria-hidden="true"><path fill="currentColor" d="M1 1h28v7H18v21h-7V8H1zM1 12h6v12H1zm22 0h6v12h-6z"/></svg>TOPBXB</a>
      <a class="org" href="/organizations?manage=1" title="${vi ? 'Đổi công ty' : 'Switch organization'}"><span id="company">${vi ? 'Công ty' : 'Organization'}</span><span aria-hidden="true">⇅</span></a>
      <nav aria-label="${vi ? 'Điều hướng' : 'Navigation'}">${nav}<details class="nav-more"><summary><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h.01M12 12h.01M19 12h.01"/></svg>${pages.more}</summary><div class="nav-more-list" aria-label="${moreLabel}">${extraNav}</div></details></nav>
      <footer><span id="account"></span><a id="lang" href="?lang=${vi ? 'en' : 'vi'}">${vi ? 'English' : 'Tiếng Việt'}</a></footer>
    </aside>
    <main id="main"><div class="busy" role="status">${vi ? 'Đang tải…' : 'Loading…'}</div></main>
    <noscript>${vi ? 'Hãy bật JavaScript để quản lý công việc.' : 'Enable JavaScript to manage your work.'}</noscript>
    <dialog aria-labelledby="modal-title"><form id="edit"><h2 id="modal-title"></h2>
      <div id="fields"></div><p id="problem" role="alert"></p>
      <div class="actions"><button id="cancel" type="button">${vi ? 'Hủy' : 'Cancel'}</button><button class="primary" id="save"></button></div>
    </form></dialog><div role="status" id="notice" hidden></div>
    <script>(()=>{'use strict';\n${controller}\n${forms}\n${views}\n${business}\nstart()})()</script>
    </body></html>`
}
