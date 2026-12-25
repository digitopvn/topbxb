// Builds an AK Render Page Spec from work the requester can already see. TOPBXB
// never calls the renderer and never hands it a grant: the agent publishes the
// returned spec. Names (as written), statuses, progress and dates leave with it,
// so keep notes, blocker text, contacts, amounts and record references out.
import { z } from 'zod'
import type { Actor, Env } from '../shared.js'
import { admin, local } from './access.js'
import { ref, tool } from './core.js'
import { metrics, scoped, type taskRows } from './reports.js'

type Row = Awaited<ReturnType<typeof taskRows>>[number]

// Block limits of the AK Render catalog.
const BOARD_CARDS = 60
const CHART_ITEMS = 40
const CHART_LANES = 8
// Lower than the block limits: the agent copies the whole spec into its publish call.
const DEADLINES = 60
const MAX_CARDS = 120
const WEEKS = 16

// Cut by code point, so a limit never leaves half an emoji behind.
const clip = (text: string, size: number) =>
  text.length > size
    ? text
        .slice(0, size - 1)
        .replace(/[\uD800-\uDBFF]$/, '')
        .trimEnd() + '…'
    : text
const shift = (day: string, days: number) => {
  const date = new Date(day + 'T00:00:00Z')
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}
const monday = (day: string) => shift(day, -((new Date(day + 'T00:00:00Z').getUTCDay() + 6) % 7))
const short = (day: string) => day.slice(8) + '/' + day.slice(5, 7)

// Deadlines are read in the task's own time zone, as the workspace timeline does.
function span(row: Row) {
  const end = row.due_at
    ? new Date(row.due_at).toLocaleDateString('sv-SE', {
        timeZone: row.timezone,
      })
    : row.due_date
  const last = end || row.start_on
  const first = row.start_on || last
  return first && last ? { start: first, end: last < first ? first : last, due: end } : undefined
}

function chunks<T>(rows: T[], size: number) {
  const out: T[][] = []
  for (let i = 0; i < rows.length; i += size) out.push(rows.slice(i, i + size))
  return out
}

async function teamsByProject(env: Env, a: Actor) {
  const { results } = await env.DB.prepare(
    'SELECT p.id project,m.name team FROM projects p JOIN teams m ON m.org_id=p.org_id AND m.id=p.team_id WHERE p.org_id=?',
  )
    .bind(a.orgId)
    .all<{ project: string; team: string }>()
  // Only projects of visible tasks are ever looked up.
  return new Map(results.map((r) => [r.project, r.team]))
}

export const dashboardTools = {
  reports_dashboard: tool(
    'dashboards',
    'Build an interactive work dashboard (by team, by member, kanban, Gantt, deadlines) as an AK Render page spec, limited to what the requester can see. Publish `spec` with the ak-render `publish` tool using visibility private, and send the link only to the requester in a private conversation. Never add other TOPBXB data to the spec.',
    {
      project_ref: ref.optional(),
      team_ref: ref.optional(),
      member_ref: ref.optional(),
      from: z.iso.date().optional().describe('First week of the Gantt chart. Defaults to two weeks ago.'),
    },
    false,
    async (env, a, args) => {
      const { rows, name } = await scoped(env, a, args)
      const t = (en: string, vi: string) => local(a, en, vi)
      const teams = await teamsByProject(env, a)
      const today = new Date().toLocaleDateString('sv-SE', {
        timeZone: 'Asia/Ho_Chi_Minh',
      })
      const work = rows.filter((r) => r.leaf && r.status !== 'cancelled')
      // Tiles count the same leaf tasks as the tables and boards below them.
      const report = metrics(a, work)
      const open = work.filter((r) => r.open)
      // Open work first, so a limit drops finished cards before unfinished ones.
      const ordered = [...open, ...work.filter((r) => !r.open)]
      const shown = ordered.slice(0, MAX_CARDS)
      const unassigned = t('Unassigned', 'Chưa giao')
      const states: Record<string, string> = {
        todo: t('To do', 'Cần làm'),
        in_progress: t('In progress', 'Đang làm'),
        blocked: t('Blocked', 'Bị kẹt'),
        done: t('Done', 'Hoàn tất'),
      }
      // The renderer accepts only lowercase letters, digits and dashes in ids.
      const column = (status: string) => status.replace('_', '-')
      const state = (r: Row) => (r.overdue ? t('Overdue', 'Quá hạn') : states[r.status])
      const title = (r: Row) => clip(r.title, 200)

      // Managers compare people. Everyone else sees only their own row, the same
      // limit a member report applies.
      const everyone = admin(a) || a.role === 'lead'
      const summarize = (label: string, key: (r: Row) => string, list: Row[], note?: (r: Row) => string) => {
        const groups = new Map<string, Row[]>()
        for (const row of list) groups.set(key(row), [...(groups.get(key(row)) ?? []), row])
        return {
          type: 'table',
          title: label,
          columns: [
            t('Name', 'Tên'),
            t('Open', 'Đang mở'),
            t('Blocked', 'Bị kẹt'),
            t('Overdue', 'Quá hạn'),
            t('Done', 'Xong'),
            t('Progress', 'Tiến độ'),
          ],
          rows: [...groups.values()]
            .map((items) => {
              const done = items.filter((r) => r.status === 'done').length
              return [
                clip(note ? note(items[0]) : key(items[0]), 200),
                String(items.length - done),
                String(items.filter((r) => r.status === 'blocked').length),
                String(items.filter((r) => r.overdue).length),
                String(done),
                Math.round((100 * done) / items.length) + '%',
              ]
            })
            .sort((x, y) => x[0].localeCompare(y[0], a.locale)),
        }
      }
      const overview: object[] = []
      if (work.length) {
        overview.push(
          summarize(t('By team', 'Theo nhóm'), (r) => teams.get(r.project_ref) ?? '—', work),
          summarize(
            t('By project', 'Theo dự án'),
            (r) => r.project_ref,
            work,
            (r) => r.project_name,
          ),
        )
        const people = everyone ? work : work.filter((r) => r.assignee_ref === a.userId)
        if (people.length)
          overview.push(
            summarize(
              t('By member', 'Theo thành viên'),
              (r) => r.assignee_ref ?? '',
              people,
              (r) => r.assignee_name ?? unassigned,
            ),
          )
      } else overview.push({ type: 'text', text: report.summary })

      const boards = chunks(shown, BOARD_CARDS).map((cards, i) => ({
        type: 'kanban',
        ...(i ? { title: t('Continued', 'Tiếp theo') } : {}),
        columns: Object.entries(states).map(([status, label]) => ({ id: column(status), title: label })),
        cards: cards.map((r) => ({
          title: title(r),
          column: column(r.status),
          owner: clip(r.assignee_name ?? unassigned, 80),
          tags: [clip(r.project_name, 40)],
          ...(r.overdue ? { status: state(r) } : {}),
        })),
      }))

      const first = monday(args.from ?? shift(today, -14))
      const weeks = Array.from({ length: WEEKS }, (_, i) => shift(first, 7 * i))
      const labels = weeks.map(short)
      const last = shift(first, 7 * WEEKS - 1)
      const week = (day: string) =>
        labels[
          Math.max(
            0,
            weeks.findLastIndex((w) => w <= day),
          )
        ]
      const dated = shown.flatMap((r) => {
        const when = span(r)
        return when ? [{ r, ...when }] : []
      })
      const inWindow = dated
        .filter((x) => x.start <= last && x.end >= first)
        .sort((x, y) => x.r.project_name.localeCompare(y.r.project_name) || x.start.localeCompare(y.start))
      // A chart holds a fixed number of lanes and bars, so start another when full.
      const charts: { lanes: Map<string, string>; items: typeof inWindow }[] = []
      for (const item of inWindow) {
        let chart = charts.at(-1)
        if (
          !chart ||
          chart.items.length === CHART_ITEMS ||
          (!chart.lanes.has(item.r.project_ref) && chart.lanes.size === CHART_LANES)
        )
          charts.push((chart = { lanes: new Map(), items: [] }))
        if (!chart.lanes.has(item.r.project_ref)) chart.lanes.set(item.r.project_ref, 'p' + chart.lanes.size)
        chart.items.push(item)
      }
      const gantt = charts.map((chart) => ({
        type: 'roadmap',
        title: t('By week from ', 'Theo tuần từ ') + short(first) + ' – ' + short(last),
        periods: labels,
        lanes: [...chart.lanes].map(([project, id]) => ({
          id,
          title: clip(chart.items.find((x) => x.r.project_ref === project)!.r.project_name, 200),
        })),
        items: chart.items.map(({ r, start, end }) => ({
          title: clip(title(r) + ' · ' + (r.assignee_name ?? unassigned), 200),
          lane: chart.lanes.get(r.project_ref)!,
          start: week(start),
          end: week(end > last ? last : end),
          status:
            r.status === 'done'
              ? 'done'
              : r.overdue || r.status === 'blocked'
                ? 'at-risk'
                : r.status === 'in_progress'
                  ? 'active'
                  : 'planned',
        })),
      }))

      // A parent task with its own deadline is a milestone. Upcoming dates come
      // first, then the most recently missed, so a limit never hides what is next.
      const due = rows.flatMap((r) => {
        const when = r.open ? span(r) : undefined
        return when?.due ? [{ r, end: when.due }] : []
      })
      const deadlines = [
        ...due.filter((x) => x.end >= today).sort((x, y) => x.end.localeCompare(y.end)),
        ...due.filter((x) => x.end < today).sort((x, y) => y.end.localeCompare(x.end)),
      ]
      const timeline = deadlines.length
        ? {
            type: 'timeline',
            items: deadlines.slice(0, DEADLINES).map(({ r, end }) => ({
              when: short(end) + '/' + end.slice(0, 4),
              title: title(r),
              text: [r.assignee_name ?? unassigned, r.project_name, state(r)]
                .join(' · ')
                .replace(/[*`\[\]<>]/g, ''),
            })),
          }
        : {
            type: 'text',
            text: t('No open deadlines.', 'Không có hạn nào đang mở.'),
          }

      const heading = clip(t('Work progress', 'Tiến độ công việc') + (name ? ' · ' + name : ''), 200)
      const omitted = {
        cards: work.length - shown.length,
        undated: shown.length - dated.length,
        outside_gantt: dated.length - inWindow.length,
        deadlines: Math.max(0, deadlines.length - DEADLINES),
      }
      // Say on the page itself what it leaves out, not only in the tool result.
      const gaps = [
        omitted.cards &&
          t(`${omitted.cards} tasks over the size limit`, `${omitted.cards} việc vượt giới hạn hiển thị`),
        omitted.outside_gantt &&
          t(
            `${omitted.outside_gantt} outside the Gantt weeks`,
            `${omitted.outside_gantt} việc ngoài khoảng tuần của Gantt`,
          ),
        omitted.undated && t(`${omitted.undated} without a date`, `${omitted.undated} việc chưa có ngày`),
        omitted.deadlines &&
          t(`${omitted.deadlines} more deadlines`, `${omitted.deadlines} hạn khác chưa liệt kê`),
      ].filter(Boolean)
      const stats = (label: string, value: number | string) => ({
        label,
        value: String(value),
      })
      return {
        summary: report.summary,
        as_of: report.as_of,
        omitted,
        spec: {
          version: 1,
          meta: { title: heading, locale: a.locale },
          blocks: [
            { type: 'heading', level: 1, text: heading },
            {
              type: 'text',
              text:
                t('Private. Data as of ', 'Riêng tư. Số liệu lúc ') +
                new Date(report.as_of).toLocaleString(a.locale === 'vi' ? 'vi-VN' : 'en-GB', {
                  timeZone: 'Asia/Ho_Chi_Minh',
                }) +
                (gaps.length
                  ? t('. Not shown: ', '. Chưa hiển thị: ') +
                    gaps.join(', ') +
                    t('. Narrow by project or team.', '. Hãy lọc theo dự án hoặc nhóm.')
                  : ''),
            },
            {
              type: 'stats',
              items: [
                stats(t('Done', 'Hoàn tất'), `${report.done}/${report.total}`),
                stats(t('Blocked', 'Bị kẹt'), report.blocked),
                stats(t('Overdue', 'Quá hạn'), report.overdue),
                stats(t('Need an owner', 'Cần giao'), report.unassigned + report.needs_reassignment),
              ],
            },
            {
              type: 'tabs',
              items: [
                {
                  id: 'overview',
                  title: t('Overview', 'Tổng quan'),
                  blocks: overview,
                },
                {
                  id: 'kanban',
                  title: 'Kanban',
                  blocks: boards.length ? boards : [{ type: 'text', text: report.summary }],
                },
                {
                  id: 'gantt',
                  title: 'Gantt',
                  blocks: gantt.length
                    ? gantt
                    : [
                        {
                          type: 'text',
                          text: t(
                            'No dated work in these weeks.',
                            'Không có việc có ngày trong các tuần này.',
                          ),
                        },
                      ],
                },
                {
                  id: 'timeline',
                  title: t('Deadlines', 'Hạn sắp tới'),
                  blocks: [timeline],
                },
              ],
            },
          ],
        },
        next_step: t(
          'Publish spec with ak-render publish (visibility private) and send the link only in this private conversation. Without ak-render, share the summary and say the dashboard was not built.',
          'Đăng spec bằng ak-render publish (visibility private) và chỉ gửi liên kết trong cuộc trò chuyện riêng này. Chưa có ak-render thì gửi bản tóm tắt và nói rõ chưa dựng được dashboard.',
        ),
      }
    },
  ),
}
