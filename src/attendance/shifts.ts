import { z } from 'zod'
import { AppError, mutate, type Actor, type Env } from '../shared.js'
import { local } from '../work/access.js'
import { invalid, note, ref, version } from '../work/core.js'
import { employee, forbidden, subjectExists, operation, query, record, times } from './core.js'

type Shift = {
  id: string
  member_id: string
  version: number
  start_minute: number
  end_minute: number
  status: 'pending' | 'approved' | 'rejected'
  note: string | null
}
const stamp = z.iso.datetime({ offset: true })
const interval = { start_at: stamp, end_at: stamp }
const edit = { attendance_ref: ref, ...version }
const overlap = `EXISTS(SELECT 1 FROM attendance_current r JOIN principal USING(org_id)
  WHERE r.member_id=? AND r.id<>? AND r.status<>'rejected' AND r.start_minute<? AND r.end_minute>?)`
const frozen = `EXISTS(SELECT 1 FROM payroll_current r JOIN principal USING(org_id)
  WHERE r.member_id=? AND r.status<>'draft'
  AND ((r.start_minute<? AND r.end_minute>?) OR (r.start_minute<? AND r.end_minute>?)))`

async function append(e: Env, a: Actor, action: string, shift: Shift, reason: string | null, prior?: Shift) {
  const { id, member_id: person, start_minute: start, end_minute: end, status, version, note } = shift
  const locked = [person, end, start, prior?.end_minute ?? end, prior?.start_minute ?? start]
  const collision = [person, id, end, start]
  const changed = await query(e, a, `SELECT ${frozen} frozen,${overlap} overlap`, ...locked, ...collision).first<{
    frozen: number
    overlap: number
  }>()
  if (changed?.frozen)
    throw new AppError(
      'PERIOD_LOCKED',
      local(
        a,
        'Reopen the approved pay run before changing this shift.',
        'Mở lại bảng lương đã duyệt trước khi sửa ca.',
      ),
      409,
    )
  if (changed?.overlap)
    throw new AppError(
      'SHIFT_OVERLAP',
      local(
        a,
        'This overlaps another shift. Check the start and end.',
        'Ca này trùng ca khác. Kiểm tra giờ bắt đầu và kết thúc.',
      ),
      409,
    )
  // The primary key enforces the next revision. Recheck both the original and
  // destination months so moving a shift cannot change a locked period.
  await mutate(
    e,
    a,
    [
      query(
        e,
        a,
        `INSERT INTO attendance_revisions
    (org_id,id,version,member_id,start_minute,end_minute,status,note,reason,changed_by)
    SELECT ?,?,?,?,?,?,?,?,?,? WHERE ${subjectExists(a, !!prior)} AND NOT ${frozen} AND NOT ${overlap}`,
        a.orgId,
        id,
        version,
        person,
        start,
        end,
        status,
        note,
        reason,
        a.userId,
        person,
        ...locked,
        ...collision,
      ),
    ],
    'attendance',
    id,
    action,
  )
  return { ref: id, version, status, member_ref: person, minutes: end - start }
}

export const shiftTools = {
  attendance_record: operation(
    'attendance',
    'Submit a completed shift for review. Include time offsets and whole minutes.',
    { member_ref: ref.optional(), ...interval, note: note.optional() },
    'work:write',
    async (e, a, p) => {
      const person = await employee(e, a, p.member_ref)
      const { start, end } = times(a, p.start_at, p.end_at)
      return append(
        e,
        a,
        'attendance_record',
        {
          id: crypto.randomUUID(),
          member_id: person!,
          version: 1,
          start_minute: start,
          end_minute: end,
          status: 'pending',
          note: p.note ?? null,
        },
        null,
      )
    },
  ),
  attendance_correct: operation(
    'attendance',
    'Correct an unlocked shift with a reason. The revision returns to review.',
    { ...edit, ...interval, reason: note },
    'work:write',
    async (e, a, p) => {
      const entry = await record<Shift>(e, a, 'attendance_current', p.attendance_ref, p.expected_version)
      const { start, end } = times(a, p.start_at, p.end_at)
      return append(
        e,
        a,
        'attendance_correct',
        { ...entry, version: entry.version + 1, start_minute: start, end_minute: end, status: 'pending' },
        p.reason,
        entry,
      )
    },
  ),
  attendance_decide: operation(
    'attendance',
    'Approve or reject a pending shift. Give a reason for rejection.',
    { ...edit, status: z.enum(['approved', 'rejected']), reason: note.optional() },
    'org:admin',
    async (e, a, p) => {
      const entry = await record<Shift>(e, a, 'attendance_current', p.attendance_ref, p.expected_version)
      if (entry.member_id === a.userId && a.role !== 'owner') forbidden(a)
      if (entry.status !== 'pending') invalid(a, 'Choose a pending shift.', 'Chọn ca đang chờ duyệt.')
      if (p.status === 'rejected' && !p.reason)
        invalid(a, 'Explain what needs correction.', 'Cho biết nội dung cần chỉnh sửa.')
      return append(
        e,
        a,
        'attendance_' + p.status,
        { ...entry, version: entry.version + 1, status: p.status },
        p.reason ?? null,
        entry,
      )
    },
  ),
}
