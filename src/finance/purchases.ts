import { z } from 'zod'
import { invalid, note, ref, version } from '../work/core.js'
import { amount, authorizeAmount, check, finance, query, resolve, save } from './core.js'

export const purchaseTools = {
  purchases_create: finance(
    'Request a purchase, expense or service in VND. No order is sent.',
    { number: ref, date: z.iso.date(), vendor_ref: ref, center_ref: ref, description: note, amount },
    true,
    async (e, a, p) => {
      const vendor = await resolve(e, a, 'vendors', p.vendor_ref)
      const center = await resolve(e, a, 'centers', p.center_ref)
      const id = crypto.randomUUID()
      await save(
        e,
        a,
        'purchases_create',
        'purchase',
        id,
        [
          e.DB.prepare(
            `INSERT INTO finance_purchases(org_id,id,name,date,vendor_id,terms_version,center_id,description,amount)
        VALUES(?,?,?,?,?,?,?,?,?)`,
          ).bind(a.orgId, id, p.number, p.date, vendor.id, vendor.version, center.id, p.description, p.amount),
        ],
        [
          check(
            e,
            a,
            'EXISTS(SELECT 1 FROM vendors WHERE id=? AND version=?) AND ? IN (SELECT id FROM centers)',
            vendor.id,
            vendor.version,
            center.id,
          ),
        ],
        p.date,
      )
      return { ref: id, name: p.number, version: 1, status: 'requested' }
    },
  ),
  purchases_update: finance(
    'Approve, record an order, receive by delivery reference (omit amount for the remaining VND value), or cancel before receipt. No external action.',
    {
      purchase_ref: ref,
      ...version,
      action: z.enum(['approve', 'order', 'receive', 'cancel']),
      date: z.iso.date().optional(),
      amount: amount.optional(),
      reference: ref.optional(),
    },
    true,
    async (e, a, p) => {
      const b = await resolve(e, a, 'purchases', p.purchase_ref)
      const last =
        (await query(
          e,
          a,
          `SELECT date FROM finance_purchase_events JOIN principal USING(org_id)
         WHERE purchase_id=? ORDER BY version DESC LIMIT 1`,
          b.id,
        ).first<string>('date')) ?? b.date
      const date = p.date ?? last
      if (date < last)
        invalid(a, 'Choose a date on or after the last step.', 'Chọn ngày từ lần cập nhật trước trở đi.')
      if (p.action === 'receive' && !p.reference)
        invalid(a, 'Enter the delivery receipt reference.', 'Nhập số phiếu nhận hàng.')
      if (p.action !== 'receive' && (p.amount !== undefined || p.reference))
        invalid(a, 'Only a receipt takes a value and reference.', 'Chỉ nhập giá trị và số phiếu khi nhận hàng.')
      const allowed = {
        approve: ['requested'],
        order: ['approved'],
        receive: ['ordered', 'partial'],
        cancel: ['requested', 'approved', 'ordered'],
      }
      if (!allowed[p.action].includes(b.status))
        invalid(
          a,
          'Check the current purchase status before this step.',
          'Kiểm tra trạng thái mua hàng trước bước này.',
        )
      const checks = [check(e, a, 'EXISTS(SELECT 1 FROM purchases WHERE id=? AND version=?)', b.id, b.version)]
      if (p.action === 'approve') await authorizeAmount(e, a, b.amount, checks)
      const delta = p.action === 'receive' ? (p.amount ?? b.amount - b.received) : 0
      if (delta > b.amount - b.received)
        invalid(a, 'This exceeds the unreceived amount.', 'Giá trị vượt quá phần chưa nhận.')
      const received = b.received + delta
      const status = {
        approve: 'approved',
        order: 'ordered',
        receive: received === b.amount ? 'received' : 'partial',
        cancel: 'cancelled',
      }[p.action]
      await save(
        e,
        a,
        'purchases_' + p.action,
        'purchase',
        b.id,
        [
          e.DB.prepare(
            'UPDATE finance_purchases SET status=?,received=?,version=version+1 WHERE org_id=? AND id=? AND version=?',
          ).bind(status, received, a.orgId, b.id, p.expected_version),
          e.DB.prepare(
            `INSERT INTO finance_purchase_events(org_id,purchase_id,version,date,status,received,reference)
          VALUES(?,?,?,?,?,?,?)`,
          ).bind(a.orgId, b.id, b.version + 1, date, status, received, p.reference ?? null),
        ],
        checks,
        date,
      )
      return { ref: b.id, name: b.name, version: b.version + 1, status, received }
    },
  ),
}
