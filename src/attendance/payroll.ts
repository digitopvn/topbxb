import { z } from 'zod'
import { AppError, mutate, type Actor, type Env } from '../shared.js'
import { local } from '../work/access.js'
import { invalid, note, ref, version } from '../work/core.js'
import { employee, forbidden, subjectExists, operation, period, query, record, stale, windowFor } from './core.js'

type Payroll = {
  id: string
  version: number
  member_id: string
  period: string
  status: 'draft' | 'approved' | 'locked'
  minutes: number
  hourly_rate: number
  gross_pay: number
  adjustment: number
  adjustment_reason: string | null
  sources: string
}
type Source = { ref: string; version: number; minutes: number; status: string }
const attendanceOn = `NOT EXISTS(SELECT 1 FROM feature_overrides JOIN principal USING(org_id)
  WHERE feature='attendance' AND enabled=0)`
// Stable ordering keeps equal-duration corrections detectable and includes any
// pending submission that arrives while a payroll approval is in flight.
const shifts = `SELECT json_group_array(json_object('ref',id,'version',version,'minutes',duration,'status',status))
  FROM (SELECT id,version,MIN(end_minute,?)-MAX(start_minute,?) duration,status
    FROM attendance_current JOIN principal USING(org_id) WHERE member_id=? AND start_minute<? AND end_minute>?
      AND status<>'rejected' ORDER BY id)`
function args(row: { member_id: string; period: string }) {
  const { start, end } = windowFor(row.period)
  return [end, start, row.member_id, end, start]
}

async function snapshot(e: Env, a: Actor, row: { member_id: string; period: string }) {
  const sources = await query(
    e,
    a,
    `SELECT (${shifts}) sources FROM principal WHERE ${attendanceOn}`,
    ...args(row),
  ).first<string>('sources')
  if (!sources)
    throw new AppError(
      'FEATURE_DISABLED',
      local(a, 'Enable attendance to check payroll sources.', 'Bật chấm công để đối chiếu bảng lương.'),
      403,
    )
  const entries = JSON.parse(sources) as Source[]
  if (!entries.length) invalid(a, 'No approved shifts in this period.', 'Chưa có ca được duyệt trong kỳ.')
  if (entries.some((x) => x.status !== 'approved'))
    invalid(a, 'Review pending shifts first.', 'Duyệt các ca còn chờ trước.')
  return { sources, minutes: entries.reduce((sum, x) => sum + x.minutes, 0) }
}

async function append(e: Env, a: Actor, row: Payroll, action: string, reason?: string) {
  const { start, end } = windowFor(row.period)
  const checked = action !== 'reopen'
  const compare = checked ? `AND (${shifts})=?` : ''
  await mutate(
    e,
    a,
    [
      query(
        e,
        a,
        `INSERT INTO payroll_revisions
    (org_id,id,version,member_id,period,start_minute,end_minute,status,minutes,hourly_rate,adjustment,gross_pay,
     sources,adjustment_reason,reason,changed_by)
    SELECT ?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?
      WHERE ${subjectExists(a, true)} AND ${attendanceOn} ${compare}`,
        a.orgId,
        row.id,
        row.version,
        row.member_id,
        row.period,
        start,
        end,
        row.status,
        row.minutes,
        row.hourly_rate,
        row.adjustment,
        row.gross_pay,
        row.sources,
        row.adjustment_reason,
        reason ?? null,
        a.userId,
        row.member_id,
        ...(checked ? [...args(row), row.sources] : []),
      ),
    ],
    'payroll',
    row.id,
    'payroll_' + action,
  )
  return {
    ref: row.id,
    member_ref: row.member_id,
    version: row.version,
    status: row.status,
    period: row.period,
    minutes: row.minutes,
    hourly_rate: row.hourly_rate,
    adjustment: row.adjustment,
    gross_pay: row.gross_pay,
    currency: 'VND',
  }
}

export const payrollTools = {
  payroll_draft: operation(
    'payroll',
    'Prepare an internal gross pay draft from approved shifts. Supply whole VND per hour and explain adjustments.',
    {
      member_ref: ref,
      period,
      hourly_rate: z.number().int().positive(),
      adjustment: z.number().int().default(0),
      reason: note.optional(),
      expected_version: z.number().int().nonnegative().default(0),
    },
    'org:admin',
    async (e, a, p) => {
      const person = await employee(e, a, p.member_ref, false, 'attendance_current')
      if (!person) forbidden(a)
      const current = await query(
        e,
        a,
        `SELECT id,version,status FROM payroll_current JOIN principal USING(org_id)
        WHERE member_id=? AND period=?`,
        person,
        p.period,
      ).first<Payroll>()
      if ((current?.version ?? 0) !== p.expected_version) stale(a)
      if (current && current.status !== 'draft')
        invalid(a, 'Reopen this pay run first.', 'Hãy mở lại bảng lương trước.')
      if (p.adjustment !== 0 && !p.reason) invalid(a, 'Provide a reason for the adjustment.', 'Nhập lý do điều chỉnh.')
      const key = { member_id: person, period: p.period }
      const data = await snapshot(e, a, key)
      // Round the entire month's gross once, to the nearest whole dong. Never round each shift.
      const base = (BigInt(data.minutes) * BigInt(p.hourly_rate) + 30n) / 60n
      const gross = Number(base + BigInt(p.adjustment))
      if (!Number.isSafeInteger(gross) || gross < 0)
        invalid(a, 'Check rate and adjustment.', 'Kiểm tra đơn giá và khoản điều chỉnh.')
      return append(
        e,
        a,
        {
          ...key,
          ...data,
          id: current?.id ?? crypto.randomUUID(),
          version: p.expected_version + 1,
          status: 'draft',
          hourly_rate: p.hourly_rate,
          gross_pay: gross,
          adjustment: p.adjustment,
          adjustment_reason: p.reason ?? null,
        },
        'draft',
      )
    },
  ),
  payroll_update: operation(
    'payroll',
    'Approve a current draft, lock a statement for its employee or reopen with a reason. No transfers.',
    { payroll_ref: ref, ...version, action: z.enum(['approve', 'lock', 'reopen']), reason: note.optional() },
    'org:admin',
    async (e, a, p) => {
      const row = await record<Payroll>(e, a, 'payroll_current', p.payroll_ref, p.expected_version)
      if (row.member_id === a.userId && a.role !== 'owner') forbidden(a)
      const allowed = { approve: ['draft'], lock: ['approved'], reopen: ['approved', 'locked'] }
      if (!allowed[p.action].includes(row.status))
        invalid(a, 'Check the pay run status first.', 'Hãy kiểm tra trạng thái bảng lương.')
      if (p.action === 'reopen') {
        if (!p.reason) invalid(a, 'Explain why you are reopening.', 'Nhập lý do mở lại.')
        if (row.status === 'locked' && a.role !== 'owner') forbidden(a)
      } else if ((await snapshot(e, a, row)).sources !== row.sources) {
        throw new AppError(
          'STALE_DRAFT',
          local(a, 'Shifts changed. Recalculate the draft.', 'Ca đã thay đổi. Tính lại bản nháp.'),
          409,
        )
      }
      const status = ({ approve: 'approved', lock: 'locked', reopen: 'draft' } as const)[p.action]
      return append(e, a, { ...row, status, version: row.version + 1 }, p.action, p.reason)
    },
  ),
}
