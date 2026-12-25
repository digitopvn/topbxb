import { z } from 'zod'
import { AppError, isEnabled, mutate, type Actor, type Env } from '../shared.js'
import {
  admin,
  getVisibleEntity,
  local,
  member,
  missing,
  projectParticipant,
  team,
  validateAssignee,
  visibility,
  type Row,
} from './access.js'
import { invalid, note, page, paginate, ref, tool } from './core.js'

// Days follow Vietnam time, like the finance and attendance queues.
const vietnam = (date: string) => new Date(date + 'T00:00:00+07:00')
const today = () => new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 10)
const shift = (date: string, days: number) =>
  new Date(Date.parse(date) + days * 864e5).toISOString().slice(0, 10)

function period(a: Actor, from?: string, to?: string) {
  const end = to ?? today()
  const start = from ?? shift(end, -29)
  if (start > end || start < shift(end, -365))
    invalid(a, 'Choose a period of at most one year.', 'Hãy chọn khoảng thời gian tối đa một năm.')
  return { from: start, to: end, since: vietnam(start).toISOString(), until: vietnam(shift(end, 1)).toISOString() }
}

// Who may take a record back: the person who wrote it, or someone who manages the project.
function manages(a: Actor) {
  if (!['owner', 'admin', 'lead'].includes(a.role)) return { sql: '0', params: [] as string[] }
  return visibility(a, 'project', 'p', true)
}

async function record(
  env: Env,
  a: Actor,
  args: { member_ref: string; project_ref?: string; task_ref?: string; note: string; source?: string },
) {
  const task = args.task_ref ? await getVisibleEntity(env, a, 'task', args.task_ref) : undefined
  if (!task && !args.project_ref)
    invalid(a, 'Name the project or the task.', 'Hãy chọn dự án hoặc công việc.')
  const project = await getVisibleEntity(env, a, 'project', args.project_ref ?? task!.project_id)
  if (task && task.project_id !== project.id)
    invalid(a, 'Choose a task in the same project.', 'Hãy chọn việc cùng dự án.')
  const refusal = (err: unknown): never => {
    if (!(err instanceof AppError) || !['NOT_FOUND', 'FORBIDDEN'].includes(err.code)) throw err
    throw new AppError(
      err.code,
      local(
        a,
        'This person cannot take part in the project. Choose someone else.',
        'Người này chưa tham gia được dự án. Hãy chọn người khác.',
      ),
      err.status,
      [{ field: 'member_ref' }],
    )
  }
  // A mistyped name stays "not found"; only a real colleague can be refused for the project.
  const person = await member(env, a, args.member_ref)
  const userId = await validateAssignee(env, a, project.id, person.id).catch(refusal)
  const duplicate = () =>
    new AppError(
      'DUPLICATE_SOURCE',
      local(a, 'This message was already recorded for this person.', 'Tin nhắn này đã được ghi nhận cho người này.'),
      409,
    )
  const recorded = () =>
    env.DB.prepare('SELECT 1 FROM recognitions WHERE org_id=? AND user_id=? AND source=? AND withdrawn_at IS NULL')
      .bind(a.orgId, userId, args.source ?? null)
      .first()
  if (args.source && (await recorded())) throw duplicate()
  const id = crypto.randomUUID()
  const v = visibility(a, 'project', 'p')
  try {
    await mutate(
      env,
      a,
      [
        env.DB.prepare(
          `INSERT INTO recognitions(id,org_id,project_id,task_id,user_id,recorded_by,note,source,created_at)
          SELECT ?,?,?,?,?,?,?,?,? FROM projects p WHERE p.id=? AND p.archived=0 AND ${v.sql}
            AND ${projectParticipant('p', '?')}`,
        ).bind(
          id,
          a.orgId,
          project.id,
          task?.id ?? null,
          userId,
          a.userId,
          args.note,
          args.source ?? null,
          new Date().toISOString(),
          project.id,
          ...v.params,
          userId,
        ),
      ],
      'recognition',
      id,
      'recognitions_record',
    )
  } catch (error) {
    // Another agent recorded the same message between the check and the write.
    // Every other refused write keeps its own error, so nothing is reported as saved when it is not.
    if (args.source && error instanceof AppError && error.code === 'VERSION_CONFLICT' && (await recorded()))
      throw duplicate()
    throw error
  }
  return {
    ref: id,
    member_ref: userId,
    member_name: person.name,
    project_ref: project.id,
    project_name: project.name,
    task_ref: task?.id ?? null,
    task_title: task?.title ?? null,
    summary: local(
      a,
      `Recorded ${person.name}’s contribution in ${project.name}.`,
      `Đã ghi nhận đóng góp của ${person.name} trong ${project.name}.`,
    ),
  }
}

async function withdraw(env: Env, a: Actor, args: { recognition_ref: string }) {
  const v = visibility(a, 'project', 'p')
  const edit = manages(a)
  const found = await env.DB.prepare(
    `SELECT r.id FROM recognitions r JOIN projects p ON p.org_id=r.org_id AND p.id=r.project_id
    WHERE r.org_id=? AND r.id=? AND r.withdrawn_at IS NULL AND ${v.sql} AND (r.recorded_by=? OR ${edit.sql})`,
  )
    .bind(a.orgId, args.recognition_ref, ...v.params, a.userId, ...edit.params)
    .first()
  if (!found) missing(a)
  await mutate(
    env,
    a,
    [
      env.DB.prepare(
        `UPDATE recognitions SET withdrawn_at=?,withdrawn_by=? WHERE org_id=? AND id=? AND withdrawn_at IS NULL
        AND EXISTS (SELECT 1 FROM projects p WHERE p.org_id=recognitions.org_id AND p.id=recognitions.project_id
          AND ${v.sql} AND (recognitions.recorded_by=? OR ${edit.sql}))`,
      ).bind(
        new Date().toISOString(),
        a.userId,
        a.orgId,
        args.recognition_ref,
        ...v.params,
        a.userId,
        ...edit.params,
      ),
    ],
    'recognition',
    args.recognition_ref,
    'recognitions_withdraw',
  )
  return {
    ref: args.recognition_ref,
    summary: local(a, 'Recognition withdrawn.', 'Đã thu hồi lời ghi nhận.'),
  }
}

async function summary(
  env: Env,
  a: Actor,
  args: {
    from?: string
    to?: string
    project_ref?: string
    team_ref?: string
    member_ref?: string
    limit: number
    cursor?: string
  },
) {
  const range = period(a, args.from, args.to)
  const project = args.project_ref
    ? (await getVisibleEntity(env, a, 'project', args.project_ref, false, true)).id
    : null
  const group = args.team_ref ? (await team(env, a, args.team_ref)).id : null
  const person = args.member_ref ? await member(env, a, args.member_ref) : null
  const scope = '(? IS NULL OR p.id=?) AND (? IS NULL OR p.team_id=?)'
  const scoped = [project, project, group, group]

  const pv = visibility(a, 'project', 'p')
  const tv = visibility(a, 'task', 't')
  const edit = manages(a)
  // A linked task stays private: others see the record only if they can open the task,
  // and the person recognized keeps the note without the task they cannot open.
  const { results } = await env.DB.prepare(
    `SELECT r.id ref,r.user_id member_ref,u.name member_name,p.id project_ref,p.name project_name,
      CASE WHEN t.id IS NULL THEN NULL ELSE r.task_id END task_ref,t.title task_title,r.note,w.name recorded_by,
      r.user_id=r.recorded_by self,r.created_at,(r.recorded_by=? OR ${edit.sql}) can_withdraw
    FROM recognitions r JOIN projects p ON p.org_id=r.org_id AND p.id=r.project_id
    JOIN users u ON u.id=r.user_id JOIN users w ON w.id=r.recorded_by
    LEFT JOIN tasks t ON t.org_id=r.org_id AND t.id=r.task_id AND ${tv.sql}
    WHERE r.org_id=? AND r.withdrawn_at IS NULL AND r.created_at>=? AND r.created_at<? AND ${pv.sql}
      AND (r.task_id IS NULL OR t.id IS NOT NULL OR r.user_id=?) AND ${scope} AND (? IS NULL OR r.user_id=?)
    ORDER BY r.created_at DESC,r.id DESC`,
  )
    .bind(
      a.userId,
      ...edit.params,
      ...tv.params,
      a.orgId,
      range.since,
      range.until,
      ...pv.params,
      a.userId,
      ...scoped,
      person?.id ?? null,
      person?.id ?? null,
    )
    .all<{
      ref: string
      member_ref: string
      member_name: string
      project_name: string
      task_title: string | null
      note: string
      recorded_by: string
      self: number
      can_withdraw: number
    }>()
  const writable = a.role !== 'viewer' && a.scopes.includes('work:write')
  const records = results.map((r) => ({ ...r, self: !!r.self, can_withdraw: writable && !!r.can_withdraw }))

  type Person = { ref: string; name: string; recognitions: number; completed?: number; updates?: number }
  const people = new Map<string, Person>()
  const entry = (id: string, name: string) => {
    let row = people.get(id)
    if (!row) people.set(id, (row = { ref: id, name, recognitions: 0 }))
    return row
  }
  for (const r of records) entry(r.member_ref, r.member_name).recognitions++

  // Task history of colleagues is for managers, like reports_member.
  const who = admin(a) || a.role === 'lead' ? (person?.id ?? null) : a.userId
  const activity =
    (await isEnabled(env, a.orgId, 'tasks')) &&
    (await isEnabled(env, a.orgId, 'reports')) &&
    (!person || !who || person.id === who)
  if (activity) {
    const filters = [a.orgId, range.since, range.until, ...tv.params, ...scoped]
    const history = `FROM contributions c JOIN tasks t ON t.org_id=c.org_id AND t.id=c.task_id
      JOIN projects p ON p.org_id=t.org_id AND p.id=t.project_id`
    const where = `WHERE c.org_id=? AND c.created_at>=? AND c.created_at<? AND ${tv.sql} AND ${scope}`
    // A finished task counts once, for its owner, in the period it last became done.
    const [done, updates] = await env.DB.batch<{ id: string; name: string; n: number }>([
      env.DB.prepare(
        `SELECT u.id,u.name,COUNT(DISTINCT t.id) n ${history}
        LEFT JOIN contributions b ON b.org_id=c.org_id AND b.task_id=c.task_id AND b.version=c.version-1
        JOIN users u ON u.id=COALESCE(t.assignee_id,c.user_id)
        ${where} AND t.status='done' AND c.status='done' AND COALESCE(b.status,'')<>'done'
          AND NOT EXISTS (SELECT 1 FROM contributions n
            LEFT JOIN contributions m ON m.org_id=n.org_id AND m.task_id=n.task_id AND m.version=n.version-1
            WHERE n.org_id=c.org_id AND n.task_id=c.task_id AND n.version>c.version AND n.status='done'
              AND COALESCE(m.status,'')<>'done')
          AND (? IS NULL OR u.id=?) GROUP BY u.id,u.name`,
      ).bind(...filters, who, who),
      env.DB.prepare(
        `SELECT u.id,u.name,COUNT(*) n ${history} JOIN users u ON u.id=c.user_id
        ${where} AND c.action IN ('update','comment','complete') AND (? IS NULL OR u.id=?) GROUP BY u.id,u.name`,
      ).bind(...filters, who, who),
    ])
    for (const r of done.results) entry(r.id, r.name).completed = r.n
    for (const r of updates.results) entry(r.id, r.name).updates = r.n
    for (const r of people.values())
      if (!who || r.ref === who) Object.assign(r, { completed: r.completed ?? 0, updates: r.updates ?? 0 })
  }
  // Listed by name. TOPBXB records contributions and never ranks people.
  const items = [...people.values()].sort((x, y) => x.name.localeCompare(y.name, 'vi') || x.ref.localeCompare(y.ref))
  const found = paginate(records, args)
  const headline = items.length
    ? local(
        a,
        `${records.length} recognitions, ${items.length} people, ${range.from} to ${range.to}.`,
        `${records.length} lời ghi nhận, ${items.length} người, từ ${range.from} đến ${range.to}.`,
      )
    : local(a, 'No contributions recorded in this period.', 'Chưa có đóng góp nào trong khoảng này.')
  const lines = items.map((r) =>
    [
      r.name,
      local(a, `${r.recognitions} recognized`, `${r.recognitions} lời ghi nhận`),
      r.completed !== undefined && local(a, `${r.completed} finished`, `${r.completed} việc xong`),
      r.updates !== undefined && local(a, `${r.updates} updates`, `${r.updates} cập nhật`),
    ]
      .filter(Boolean)
      .join(' · '),
  )
  const notes = found.items.map((r) =>
    [r.member_name, r.project_name, r.task_title, r.note.replace(/\s+/g, ' '), r.recorded_by].filter(Boolean).join(' · '),
  )
  return {
    from: range.from,
    to: range.to,
    people: items,
    items: found.items,
    next_cursor: found.next_cursor,
    summary: headline,
    text: [headline, ...lines, ...notes].join('\n'),
  }
}

export const recognitionTools = {
  recognitions_record: tool(
    'recognitions',
    'Record a colleague’s contribution in a project or task, e.g. thanks said in a team chat. Pass the message reference as source so it is recorded once.',
    { member_ref: ref, project_ref: ref.optional(), task_ref: ref.optional(), note, source: ref.optional() },
    true,
    record,
  ),
  recognitions_summary: tool(
    'recognitions',
    'Summarize contributions by person: recorded recognitions, finished tasks and updates. Defaults to the last 30 days. People are listed by name, not ranked.',
    {
      ...page,
      from: z.iso.date().optional(),
      to: z.iso.date().optional(),
      project_ref: ref.optional(),
      team_ref: ref.optional(),
      member_ref: ref.optional(),
    },
    false,
    summary,
  ),
  recognitions_withdraw: tool(
    'recognitions',
    'Take back a recognition recorded by mistake. Its author or a project manager can do this.',
    { recognition_ref: ref },
    true,
    withdraw,
  ),
}
