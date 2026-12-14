import { z } from 'zod'
import { canManage, employee, operation, query, reportInput, windowFor } from './core.js'

function page<T extends { ref: string }>(rows: T[], limit: number) {
  const items = rows.slice(0, limit)
  return { items, next_cursor: rows.length > limit ? items.at(-1)?.ref : null }
}

export const reports = {
  attendance_list: operation(
    'attendance',
    'Read your shifts for a Vietnam calendar month. Administrators may select a member or all_members.',
    { ...reportInput, status: z.enum(['pending', 'approved', 'rejected']).optional() },
    'work:read',
    async (e, a, p) => {
      const person = await employee(e, a, p.member_ref, p.all_members, 'attendance_current')
      const { period, start, end } = windowFor(p.period)
      const { results } = await query(
        e,
        a,
        `SELECT r.id ref,u.name,r.member_id member_ref,r.version,r.status,r.note,r.reason,
        strftime('%Y-%m-%dT%H:%M:%SZ',r.start_minute*60,'unixepoch') start_at,
        strftime('%Y-%m-%dT%H:%M:%SZ',r.end_minute*60,'unixepoch') end_at,
        r.end_minute-r.start_minute minutes,MIN(end_minute,?)-MAX(start_minute,?) period_minutes,? period
        FROM attendance_current r JOIN principal USING(org_id) JOIN users u ON u.id=r.member_id
        WHERE (? IS NULL OR r.member_id=?) AND r.start_minute<? AND r.end_minute>?
          AND (? IS NULL OR r.status=?) AND r.id>? ORDER BY r.id LIMIT ?`,
        end,
        start,
        period,
        person,
        person,
        end,
        start,
        p.status ?? null,
        p.status ?? null,
        p.cursor ?? '',
        p.limit + 1,
      ).all<{ ref: string }>()
      return { period, ...page(results, p.limit) }
    },
  ),
  payroll_list: operation(
    'payroll',
    'Read your locked pay statement. Administrators can also review drafts and team records.',
    { ...reportInput },
    'work:read',
    async (e, a, p) => {
      const person = await employee(e, a, p.member_ref, p.all_members, 'payroll_current')
      const { period } = windowFor(p.period)
      const { results } = await query(
        e,
        a,
        `SELECT r.id ref,u.name,r.member_id member_ref,r.version,r.period,r.status,r.minutes,
        r.hourly_rate,r.gross_pay,r.adjustment,r.adjustment_reason,r.reason,
        CASE WHEN NOT EXISTS(SELECT 1 FROM feature_overrides WHERE org_id=r.org_id AND feature='attendance' AND enabled=0)
          THEN r.sources END sources
        FROM payroll_current r JOIN principal USING(org_id) JOIN users u ON u.id=r.member_id
        WHERE (? IS NULL OR r.member_id=?) AND r.period=? AND (? OR (r.status='locked' AND r.member_id=?))
          AND r.id>? ORDER BY r.id LIMIT ?`,
        person,
        person,
        period,
        +canManage(a),
        a.userId,
        p.cursor ?? '',
        p.limit + 1,
      ).all<{ ref: string; sources: string | null }>()
      return {
        period,
        currency: 'VND',
        ...page(
          results.map((x) => ({ ...x, sources: x.sources ? JSON.parse(x.sources) : null })),
          p.limit,
        ),
      }
    },
  ),
}
