import type { Env } from '../shared.js'
import { reminderCompany } from './private-gateway.js'

export type Locale = 'vi' | 'en'
interface Row {
  project_id: string
  project: string
  title: string | null
  status: string | null
  due_at: string | null
  due_date: string | null
  timezone: string | null
  assignee: string | null
  parent: number
  open_child: number
}

const limit = 1800
const horizonDays = 7

export function localTime(now: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    hourCycle: 'h23',
    hour: '2-digit',
    minute: '2-digit',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short',
  }).formatToParts(now)
  const p = Object.fromEntries(parts.map(({ type, value }) => [type, value]))
  return {
    day: p.year + '-' + p.month + '-' + p.day,
    clock: p.hour + ':' + p.minute,
    weekend: ['Sat', 'Sun'].includes(p.weekday!),
  }
}

// Names are data written by people. Keep each on one line and keep a title
// from pinging everyone in a Discord channel or a Zalo group.
function plain(value: string) {
  return value.replace(/\s+/g, ' ').trim().replaceAll('@', '@\u200b').slice(0, 80)
}

function addDays(day: string, days: number) {
  return new Date(Date.parse(day + 'T00:00:00Z') + days * 86400000).toISOString().slice(0, 10)
}

// Everything the group may see is selected here: project and task names, the
// assignee's name, deadlines, blocked state and counts. No free text, customer
// or money columns leave the database.
export async function groupDigest(
  env: Env,
  orgId: string,
  projectIds: string[],
  timeZone: string,
  locale: Locale,
  now: Date,
) {
  const vi = locale === 'vi'
  const t = (en: string, viText: string) => (vi ? viText : en)
  const company = await env.DB.prepare('SELECT name FROM organizations WHERE id=?')
    .bind(orgId)
    .first<string>('name')
  const { results } = await env.DB.prepare(
    `SELECT p.id project_id,p.name project,k.title,k.status,k.due_at,k.due_date,k.timezone,u.name assignee,
       EXISTS(SELECT 1 FROM tasks c WHERE c.org_id=k.org_id AND c.parent_id=k.id
         AND c.archived=0 AND c.status<>'cancelled') parent,
       EXISTS(SELECT 1 FROM tasks c WHERE c.org_id=k.org_id AND c.parent_id=k.id
         AND c.archived=0 AND c.status NOT IN ('done','cancelled')) open_child
     FROM projects p
     LEFT JOIN tasks k ON k.org_id=p.org_id AND k.project_id=p.id AND k.archived=0 AND k.status<>'cancelled'
       -- Someone restricted this task, so it never reaches a shared chat.
       AND NOT EXISTS(SELECT 1 FROM acl_entries d WHERE d.org_id=k.org_id AND d.kind='task'
         AND d.entity_id=k.id AND d.effect='deny')
     LEFT JOIN users u ON u.id=k.assignee_id
     WHERE p.org_id=? AND p.archived=0 AND p.id IN (SELECT value FROM json_each(?))
     ORDER BY p.name,p.id,coalesce(k.due_at,k.due_date,'9999'),k.title,k.id`,
  )
    .bind(orgId, JSON.stringify(projectIds))
    .all<Row>()
  const projects = new Map<string, { name: string; tasks: Row[] }>()
  for (const row of results) {
    const project = projects.get(row.project_id) ?? {
      name: row.project,
      tasks: [],
    }
    if (row.title !== null) project.tasks.push(row)
    projects.set(row.project_id, project)
  }
  const today = localTime(now, timeZone).day
  const short = (day: string) => day.slice(8) + '/' + day.slice(5, 7)
  const blocks: string[][] = []
  let open = 0
  for (const { name, tasks } of projects.values()) {
    // Progress counts leaf work. A parent stays listed until it is closed, unless its open subtasks already are.
    const leaves = tasks.filter((k) => !k.parent)
    const done = leaves.filter((k) => k.status === 'done').length
    const pending = tasks.filter((k) => k.status !== 'done' && !k.open_child)
    if (!pending.length) continue
    open += pending.length
    const dated = pending.map((k) => {
      const day = k.due_at ? localTime(new Date(k.due_at), timeZone).day : k.due_date
      const late = k.due_at
        ? Date.parse(k.due_at) <= now.getTime()
        : !!k.due_date && k.due_date < localTime(now, k.timezone!).day
      return { ...k, day, late }
    })
    const line = (k: (typeof dated)[number]) =>
      '• ' +
      [
        plain(k.title!),
        k.assignee ? plain(k.assignee) : t('unassigned', 'chưa có người nhận'),
        k.day && short(k.day),
      ]
        .filter(Boolean)
        .join(' · ') +
      (k.status === 'blocked' ? t(' · blocked', ' · đang bị chặn') : '')
    const block = [plain(name) + ' — ' + t(`${done}/${leaves.length} done`, `xong ${done}/${leaves.length}`)]
    const section = (title: string, rows: typeof dated) => {
      if (rows.length) block.push(title, ...rows.map(line))
    }
    const soon = addDays(today, horizonDays)
    section(
      t('Overdue:', 'Quá hạn:'),
      dated.filter((k) => k.late),
    )
    section(
      t('Next 7 days:', '7 ngày tới:'),
      dated.filter((k) => !k.late && !!k.day && k.day <= soon),
    )
    section(
      t('Blocked:', 'Đang vướng:'),
      dated.filter((k) => k.status === 'blocked' && !k.late && !(k.day && k.day <= soon)),
    )
    const rest = dated.filter((k) => !k.late && k.status !== 'blocked' && !(k.day && k.day <= soon))
    if (rest.length)
      block.push(t(`Later or undated: ${rest.length}`, `Việc sau đó hoặc chưa có hạn: ${rest.length}`))
    const last = tasks
      .map((k) => (k.due_at ? localTime(new Date(k.due_at), timeZone).day : k.due_date))
      .filter((day): day is string => !!day)
      .sort()
      .at(-1)
    if (last) block.push(t('Final deadline: ', 'Mốc cuối: ') + short(last) + '/' + last.slice(0, 4))
    blocks.push(block)
  }
  if (!open) return { open, text: '' }
  const header = reminderCompany(company ?? '') + '\n' + t('Work reminder ', 'Nhắc việc ngày ') + short(today)
  const footer = t(
    'Message me privately for details or to update a task.',
    'Nhắn riêng cho mình để xem chi tiết hoặc cập nhật việc.',
  )
  const body = fit(blocks, limit - header.length - footer.length - 4, (n) =>
    t(`… ${n} more lines`, `… còn ${n} dòng nữa`),
  )
  return { open, text: [header, ...body, '', footer].join('\n') }
}

// Share the room between projects so one long list never hides the others.
// Short projects go first and leave their unused share to the longer ones.
function fit(blocks: string[][], room: number, more: (n: number) => string) {
  const size = (lines: string[]) => lines.reduce((n, line) => n + line.length + 1, 1)
  const order = blocks.map((_, i) => i).sort((a, b) => size(blocks[a]!) - size(blocks[b]!))
  const kept: string[][] = []
  for (const [done, i] of order.entries()) {
    const lines = blocks[i]!
    const share = Math.floor(room / (order.length - done))
    let shown = lines
    if (size(lines) > share) {
      let count = 1
      while (count < lines.length && size(lines.slice(0, count + 1)) + more(lines.length).length + 1 <= share)
        count++
      // Do not end on a section title with nothing under it.
      while (count > 1 && lines[count - 1]!.endsWith(':')) count--
      shown = [...lines.slice(0, count), more(lines.length - count)]
    }
    kept[i] = shown
    room -= size(shown)
  }
  return kept.flatMap((lines) => ['', ...lines])
}
