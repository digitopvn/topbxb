import { z } from 'zod'
import { reverse } from './reversal.js'
import { invalid, note, ref, version } from '../work/core.js'
import { amount, authorizeAmount, check, finance, resolve, save } from './core.js'

export const cashTools = {
  cash_record: finance(
    'Record settled cash in whole VND, never transfer funds. Use one center or exact allocations. Use invoice_ref for payments or refunds. To reverse a standalone entry, use refund, cash_ref, a note, its full amount and current version.',
    {
      reference: ref,
      date: z.iso.date(),
      direction: z.enum(['inflow', 'expense', 'refund']),
      amount,
      center_ref: ref.optional(),
      note: note.optional(),
      invoice_ref: ref.optional(),
      cash_ref: ref.optional(),
      expected_version: version.expected_version.optional(),
      file_ref: z.uuid().optional(),
      allocations: z
        .array(z.strictObject({ center_ref: ref, amount }))
        .min(2)
        .max(10)
        .optional(),
    },
    true,
    async (e, a, p) => {
      if (p.cash_ref) {
        if (
          p.direction !== 'refund' ||
          !p.note ||
          !p.expected_version ||
          p.allocations ||
          p.center_ref ||
          p.invoice_ref ||
          p.file_ref
        )
          invalid(
            a,
            'Use a refund with the original version, amount and reason only.',
            'Dùng khoản hoàn với phiên bản, số tiền gốc và lý do.',
          )
        return reverse(e, a, { ...p, cash_ref: p.cash_ref, note: p.note, expected_version: p.expected_version })
      }
      const bill = p.invoice_ref ? await resolve(e, a, 'invoices', p.invoice_ref) : null
      if (!!bill !== (p.expected_version !== undefined) || (!bill && p.direction === 'refund'))
        invalid(
          a,
          'Include the invoice and its current version together.',
          'Cần chọn chứng từ và phiên bản hiện tại cùng lúc.',
        )
      if (p.allocations && (p.center_ref || bill || p.file_ref))
        invalid(
          a,
          'Use allocations only for a standalone transaction, in place of one center.',
          'Chỉ phân bổ giao dịch độc lập. Bỏ trung tâm đơn, chứng từ và tệp đính kèm.',
        )
      const key = p.center_ref ?? bill?.center_id
      const allocations = p.allocations ?? (key ? [{ center_ref: key, amount: p.amount }] : [])
      if (allocations.reduce((sum, x) => sum + x.amount, 0) !== p.amount)
        invalid(a, 'Allocate the exact total to cost centers.', 'Phân bổ đúng tổng tiền cho các trung tâm chi phí.')
      const splits = []
      for (const x of allocations) {
        const center = await resolve(e, a, 'centers', x.center_ref)
        splits.push({ id: center.id, amount: x.amount, project: center.project_id })
      }
      if (new Set(splits.map((x) => x.id)).size !== splits.length)
        invalid(a, 'Use each center only once.', 'Chỉ chọn mỗi trung tâm một lần.')
      const checks = [
        check(
          e,
          a,
          `(SELECT COUNT(*) FROM centers WHERE id IN (SELECT value FROM json_each(?)))=?`,
          JSON.stringify(splits.map((x) => x.id)),
          splits.length,
        ),
      ]
      if (p.file_ref) {
        if (!a.scopes.includes('work:read') || !splits[0].project)
          invalid(
            a,
            'Use a readable file from the center’s project.',
            'Dùng tệp được phép xem trong dự án của trung tâm.',
          )
        checks.push(
          check(
            e,
            a,
            `EXISTS(SELECT 1 FROM files f JOIN principal USING(org_id)
          WHERE f.id=? AND f.kind='project' AND f.entity_id=? AND f.status='ready'
          AND NOT EXISTS(SELECT 1 FROM feature_overrides WHERE org_id=f.org_id AND feature='files' AND enabled=0))`,
            p.file_ref,
            splits[0].project,
          ),
        )
      }
      const updates: D1PreparedStatement[] = []
      const refund = p.direction === 'refund'
      if (bill) {
        const direction = bill.direction === 'receivable' ? 'inflow' : 'expense'
        if (
          bill.void_reason ||
          bill.center_id !== splits[0].id ||
          p.date < bill.date ||
          (!refund && p.direction !== direction)
        )
          invalid(
            a,
            'Check invoice date, direction, center and status.',
            'Kiểm tra ngày, loại, trung tâm và trạng thái chứng từ.',
          )
        if (p.amount > (refund ? bill.paid : bill.amount - bill.paid))
          invalid(a, 'Amount exceeds the available balance.', 'Số tiền vượt quá số dư có thể ghi nhận.')
        if (refund && direction === 'inflow') await authorizeAmount(e, a, bill.amount, checks)
        checks.push(
          check(
            e,
            a,
            `EXISTS(SELECT 1 FROM invoices WHERE id=? AND version=?)
          AND NOT EXISTS(SELECT 1 FROM finance_cash m JOIN principal USING(org_id) WHERE m.invoice_id=? AND m.date>?)`,
            bill.id,
            bill.version,
            bill.id,
            p.date,
          ),
        )
        updates.push(
          e.DB.prepare(
            `UPDATE finance_invoices SET paid=paid+?,version=version+1
            WHERE org_id=? AND id=? AND version=? AND void_reason IS NULL`,
          ).bind(refund ? -p.amount : p.amount, a.orgId, bill.id, p.expected_version),
        )
      } else if (p.direction === 'expense') await authorizeAmount(e, a, p.amount, checks)
      const id = crypto.randomUUID()
      await save(
        e,
        a,
        'cash_record',
        'cash',
        id,
        [
          ...updates,
          e.DB.prepare(
            `INSERT INTO finance_cash(org_id,id,name,date,direction,amount,invoice_id,note,file_id)
          VALUES(?,?,?,?,?,?,?,?,?)`,
          ).bind(
            a.orgId,
            id,
            p.reference,
            p.date,
            p.direction,
            p.amount,
            bill?.id ?? null,
            p.note ?? null,
            p.file_ref ?? null,
          ),
          ...splits.map((x) =>
            e.DB.prepare('INSERT INTO finance_allocations(org_id,cash_id,center_id,amount) VALUES(?,?,?,?)').bind(
              a.orgId,
              id,
              x.id,
              x.amount,
            ),
          ),
        ],
        checks,
        p.date,
      )
      return {
        ref: id,
        name: p.reference,
        version: 1,
        ...(bill
          ? {
              invoice_ref: bill.id,
              invoice_version: bill.version + 1,
              outstanding: bill.amount - bill.paid + (refund ? p.amount : -p.amount),
            }
          : {}),
      }
    },
  ),
}
