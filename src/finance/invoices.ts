import { z } from 'zod'
import { invalid, note, ref, version } from '../work/core.js'
import { amount, authorizeAmount, check, finance, query, resolve, save } from './core.js'

export const invoiceTools = {
  invoices_create: finance(
    'Register an internal invoice or installment in VND. Optionally bill a sales order or received purchase. Nothing is issued externally.',
    {
      number: ref,
      date: z.iso.date(),
      due_date: z.iso.date(),
      direction: z.enum(['receivable', 'payable']),
      amount,
      center_ref: ref,
      party: ref,
      vendor_ref: ref.optional(),
      purchase_ref: ref.optional(),
      order_ref: ref.optional(),
    },
    true,
    async (e, a, p) => {
      if (p.due_date < p.date) invalid(a, 'Due date precedes the invoice.', 'Hạn thanh toán trước ngày lập chứng từ.')
      if (
        (p.order_ref && p.direction !== 'receivable') ||
        (p.purchase_ref && p.direction !== 'payable') ||
        (p.vendor_ref && p.order_ref)
      )
        invalid(a, 'Check invoice direction and source.', 'Kiểm tra loại và nguồn chứng từ.')
      const center = await resolve(e, a, 'centers', p.center_ref)
      const vendor = p.vendor_ref ? await resolve(e, a, 'vendors', p.vendor_ref) : null
      const purchase = p.purchase_ref ? await resolve(e, a, 'purchases', p.purchase_ref) : null
      const order = p.order_ref ? await resolve(e, a, 'orders_live', p.order_ref) : null
      const checks = [check(e, a, '? IN (SELECT id FROM centers)', center.id)]
      if (vendor) checks.push(check(e, a, '? IN (SELECT id FROM vendors)', vendor.id))
      if (order) {
        if (!['pending', 'fulfilled'].includes(order.status) || p.amount > order.amount_vnd)
          invalid(a, 'Check the order status and total.', 'Kiểm tra trạng thái và tổng giá trị đơn hàng.')
        // Count every installment, including ones outside the actor's current project visibility.
        checks.push(
          check(
            e,
            a,
            `EXISTS(SELECT 1 FROM orders_live s WHERE s.id=? AND s.version=? AND
          ?<=s.amount_vnd-COALESCE((SELECT SUM(amount) FROM finance_invoices i
            WHERE i.org_id=s.org_id AND i.order_id=s.id AND (i.void_date IS NULL OR i.void_date>?)),0))`,
            order.id,
            order.version,
            p.amount,
            p.date,
          ),
        )
      }
      if (purchase) {
        if (
          purchase.center_id !== center.id ||
          (vendor && vendor.id !== purchase.vendor_id) ||
          p.amount > purchase.received
        )
          invalid(
            a,
            'Match the supplier, center and received value.',
            'Đối chiếu nhà cung cấp, trung tâm và giá trị đã nhận.',
          )
        checks.push(
          check(
            e,
            a,
            `EXISTS(SELECT 1 FROM purchases b WHERE b.id=? AND b.version=? AND
          ?<=COALESCE((SELECT received FROM finance_purchase_events WHERE org_id=b.org_id AND purchase_id=b.id
            AND date<=? ORDER BY version DESC LIMIT 1),0)-COALESCE((SELECT SUM(amount) FROM finance_invoices i
            WHERE i.org_id=b.org_id AND i.purchase_id=b.id AND (i.void_date IS NULL OR i.void_date>?)),0))`,
            purchase.id,
            purchase.version,
            p.amount,
            p.date,
            p.date,
          ),
        )
      } else if (p.direction === 'payable') await authorizeAmount(e, a, p.amount, checks)
      const id = crypto.randomUUID()
      await save(
        e,
        a,
        'invoices_create',
        'invoice',
        id,
        [
          e.DB.prepare(
            `INSERT INTO finance_invoices(org_id,id,name,date,due_date,center_id,direction,party,
          vendor_id,purchase_id,order_id,amount) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`,
          ).bind(
            a.orgId,
            id,
            p.number,
            p.date,
            p.due_date,
            center.id,
            p.direction,
            p.party,
            purchase?.vendor_id ?? vendor?.id ?? null,
            purchase?.id ?? null,
            order?.id ?? null,
            p.amount,
          ),
        ],
        checks,
        p.date,
      )
      return { ref: id, name: p.number, version: 1, status: 'open', outstanding: p.amount }
    },
  ),
  invoices_void: finance(
    'Void an unpaid or fully refunded invoice in an open period. Supply a reason and a date on or after its latest movement.',
    { invoice_ref: ref, ...version, reason: note, date: z.iso.date().optional() },
    true,
    async (e, a, p) => {
      const bill = await resolve(e, a, 'invoices', p.invoice_ref)
      if (bill.paid || bill.void_reason)
        invalid(
          a,
          'Choose a non-void invoice with no net payment.',
          'Chọn chứng từ chưa hủy và không còn tiền đã thanh toán.',
        )
      const latest =
        (await query(e, a, 'SELECT MAX(date) latest FROM cash WHERE invoice_id=?', bill.id).first<string>('latest')) ??
        bill.date
      const effective = p.date ?? latest
      if (effective < latest)
        invalid(
          a,
          'Use a date on or after the invoice and its latest movement.',
          'Chọn ngày không sớm hơn ngày hóa đơn và lần thanh toán hoặc hoàn tiền gần nhất.',
        )
      await save(
        e,
        a,
        'invoices_void',
        'invoice',
        bill.id,
        [
          e.DB.prepare(
            `UPDATE finance_invoices SET void_reason=?,void_date=?,version=version+1
          WHERE org_id=? AND id=? AND version=? AND paid=0 AND void_reason IS NULL`,
          ).bind(p.reason, effective, a.orgId, bill.id, p.expected_version),
        ],
        [check(e, a, 'EXISTS(SELECT 1 FROM invoices WHERE id=? AND version=?)', bill.id, bill.version)],
        effective,
      )
      return { ref: bill.id, name: bill.name, version: p.expected_version + 1, status: 'void', void_date: effective }
    },
  ),
}
