import { z } from 'zod'
import { AppError, mutate, type Actor, type Env } from '../shared.js'
import { visibility, local, getVisibleEntity, missing, type Row } from '../work/access.js'
import { tool, invalid, ref, version, deadline, page, paginate } from '../work/core.js'
import { taskRows } from '../work/reports.js'

const iso = z.iso.datetime({ offset: true })
const when = { starts_at: iso, ends_at: iso, timezone: z.string().max(80).default('Asia/Ho_Chi_Minh') }
const times = (p: { starts_at: string; ends_at: string; timezone: string }, a: Actor) => {
  const start = deadline({ ...p, due_at: p.starts_at }).due_at!,
    end = new Date(p.ends_at).toISOString()
  if (end <= start) invalid(a, 'End after the start.', 'Giờ kết thúc phải sau giờ bắt đầu.')
  return [start, end]
}
function permitted(a: Actor, alias: string) {
  const v = visibility(a, 'project', 'pr')
  return {
    sql: `(${alias}.project_id IS NULL OR EXISTS(SELECT 1 FROM projects pr WHERE pr.id=${alias}.project_id AND pr.archived=0 AND ${v.sql}))`,
    params: v.params,
  }
}
async function list(e: Env, a: Actor, from: string, to: string) {
  const v = permitted(a, 'm')
  const { results } = await e.DB.prepare(
    `SELECT m.id ref,m.title,m.starts_at,m.ends_at,m.timezone,m.location,m.version,m.status,
 p.name project_name,u.name owner,m.owner_id=? editable,m.series_id FROM appointments m LEFT JOIN projects p ON p.org_id=m.org_id AND p.id=m.project_id
 JOIN users u ON u.id=m.owner_id WHERE m.org_id=? AND (m.owner_id=? OR m.project_id IS NOT NULL) AND ${v.sql}
 AND m.ends_at>? AND m.starts_at<? AND m.status!='cancelled' ORDER BY m.starts_at,m.id`,
  )
    .bind(a.userId, a.orgId, a.userId, ...v.params, from, to)
    .all<Row>()
  return results
}
async function save(e: Env, a: Actor, stmts: D1PreparedStatement[], id: string, name: string) {
  try {
    await mutate(e, a, stmts, 'meeting', id, name)
  } catch (err) {
    if (String(err).includes('meeting_conflict'))
      throw new AppError(
        'BUSY',
        local(a, 'You already have a meeting. Pick a different time.', 'Bạn đã có hẹn. Hãy chọn giờ khác.'),
        409,
      )
    throw err
  }
}
// Preserve the local clock across offset changes. Reject nonexistent wall times.
function shift(iso: string, tz: string, days: number) {
  if (!days) return iso
  const localTime = (d: number) =>
    Date.parse(new Date(d).toLocaleString('sv-SE', { timeZone: tz }).replace(' ', 'T') + 'Z')
  const start = Date.parse(iso),
    delta = days * 86400000
  const at = start + delta,
    desired = localTime(start) + delta,
    adjusted = at + desired - localTime(at)
  if (localTime(adjusted) !== desired)
    throw new AppError('INVALID_TIME', 'Choose a valid local time / Chọn giờ địa phương hợp lệ.')
  return new Date(adjusted).toISOString()
}
export const appointmentTools = {
  meetings_create: tool(
    'calendar',
    'Block personal time or share a meeting with everyone who can see the project. No external invitations. A weekly series keeps local time.',
    {
      title: ref,
      ...when,
      location: ref.optional(),
      project_ref: ref.optional(),
      weekly_count: z.number().int().min(1).max(12).default(1),
    },
    true,
    async (e, a, p) => {
      const [start, end] = times(p, a),
        id = crypto.randomUUID()
      const project = p.project_ref ? await getVisibleEntity(e, a, 'project', p.project_ref) : null
      const guard = visibility(a, 'project', 'pr')
      const entries = Array.from({ length: p.weekly_count }, (_, i) =>
        e.DB.prepare(
          `INSERT INTO appointments(org_id,id,series_id,owner_id,project_id,title,starts_at,ends_at,timezone,location)
 SELECT ?,?,?,?,?,?,?,?,?,? WHERE ? IS NULL OR EXISTS(SELECT 1 FROM projects pr WHERE pr.id=? AND pr.archived=0 AND ${guard.sql})`,
        ).bind(
          a.orgId,
          i ? crypto.randomUUID() : id,
          id,
          a.userId,
          project?.id ?? null,
          p.title,
          shift(start, p.timezone, i * 7),
          shift(end, p.timezone, i * 7),
          p.timezone,
          p.location ?? null,
          project?.id ?? null,
          project?.id ?? null,
          ...guard.params,
        ),
      )
      await save(e, a, entries, id, 'meetings_create')
      return {
        ref: id,
        version: 1,
        title: p.title,
        starts_at: start,
        count: entries.length,
        shared_with: project?.name ?? null,
      }
    },
  ),
  meetings_update: tool(
    'calendar',
    'Move, complete or cancel one of your meetings. For a move, give both timestamps.',
    {
      meeting_ref: ref,
      ...version,
      starts_at: iso.optional(),
      ends_at: iso.optional(),
      location: ref.nullish(),
      title: ref.optional(),
      status: z.enum(['done', 'cancelled']).optional(),
    },
    true,
    async (e, a, p) => {
      const v = permitted(a, 'm')
      const { results } = await e.DB.prepare(
        `SELECT id,title,timezone FROM appointments m WHERE m.org_id=? AND m.owner_id=? AND m.status='scheduled' AND ${v.sql} AND (m.id=? OR m.title=? COLLATE NOCASE) ORDER BY m.id=? DESC LIMIT 2`,
      )
        .bind(a.orgId, a.userId, ...v.params, p.meeting_ref, p.meeting_ref, p.meeting_ref)
        .all<Row>()
      const r = results[0]
      if (!r) missing(a)
      if (results.length > 1 && r.id !== p.meeting_ref)
        throw new AppError(
          'AMBIGUOUS_MATCH',
          local(a, 'Choose a date in calendar_list.', 'Chọn ngày hẹn từ lịch.'),
          409,
        )
      if (!!p.starts_at !== !!p.ends_at || (!p.starts_at && !p.title && p.location === undefined && !p.status))
        invalid(a, 'Provide a change and both times for a move.', 'Cung cấp đủ hai mốc giờ khi dời lịch.')
      const [start, end] = p.starts_at
        ? times({ starts_at: p.starts_at, ends_at: p.ends_at!, timezone: r.timezone }, a)
        : [null, null]
      const stmt = e.DB.prepare(
        `UPDATE appointments AS m SET title=COALESCE(?,title),location=CASE WHEN ? THEN ? ELSE location END,
 starts_at=COALESCE(?,starts_at),ends_at=COALESCE(?,ends_at),status=COALESCE(?,status),version=version+1
 WHERE org_id=? AND owner_id=? AND id=? AND version=? AND status='scheduled' AND ${v.sql}`,
      ).bind(
        p.title ?? null,
        +(p.location !== undefined),
        p.location ?? null,
        start,
        end,
        p.status ?? null,
        a.orgId,
        a.userId,
        r.id,
        p.expected_version,
        ...v.params,
      )
      await save(e, a, [stmt], r.id, 'meetings_update')
      return { ref: r.id, version: p.expected_version + 1, status: p.status ?? 'scheduled' }
    },
  ),
  calendar_list: tool(
    'calendar',
    'Read appointments and visible task deadlines in a date window. End date is exclusive. Project meetings are shared. Personal meetings stay private.',
    {
      ...page,
      from: z.iso.date().optional(),
      days: z.number().int().min(1).max(93).default(7),
      timezone: when.timezone,
    },
    false,
    async (e, a, p) => {
      deadline(p)
      const date = (at: string) => new Date(at).toLocaleDateString('sv-SE', { timeZone: p.timezone })
      const from = p.from ?? date(new Date().toISOString()),
        to = new Date(Date.parse(from) + p.days * 86400000).toISOString().slice(0, 10)
      const padding = (d: string, n: number) => new Date(Date.parse(d) + n * 86400000).toISOString()
      const [meetings, tasks] = await Promise.all([list(e, a, padding(from, -1), padding(to, 1)), taskRows(e, a)])
      const items: Row[] = [
        ...meetings.map((r) => ({
          ...r,
          day: date(r.starts_at),
          last: date(new Date(Date.parse(r.ends_at) - 1).toISOString()),
          kind: 'meeting',
        })),
        ...tasks
          .filter((r) => r.open && (r.due_at || r.due_date))
          .map((r) => ({
            kind: 'task',
            title: r.title,
            day: r.due_at ? date(r.due_at) : r.due_date,
            starts_at: r.due_at,
            project_name: r.project_name,
            owner: r.assignee_name,
            status: r.status,
            ref: r.ref,
            version: r.version,
          })),
      ]
      const visible = items
        .filter((r) => r.day < to && (r.last ?? r.day) >= from)
        .sort(
          (x, y) =>
            x.day.localeCompare(y.day) ||
            (x.starts_at ?? '').localeCompare(y.starts_at ?? '') ||
            x.ref.localeCompare(y.ref),
        ) as (Row & { ref: string })[]
      return { ...paginate(visible, p), from, to, timezone: p.timezone, total: visible.length }
    },
  ),
}
