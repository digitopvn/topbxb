import { z } from 'zod'
import { type Actor, type Env } from '../shared.js'
import { history } from './history.js'
import { missing } from '../work/access.js'
import { invalid, ref, tool, version } from '../work/core.js'
import { add, change } from './records.js'
import { find, money, requireStatus, type Sale } from './access.js'

const line = z.strictObject({ product_ref: ref, quantity: z.number().int().positive().default(1) })
export function today() {
  return new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10)
}
function checkVoucher(a: Actor, voucher: Sale) {
  const expiry = JSON.parse(voucher.details).expires_on
  if (voucher.status !== 'active' || (expiry && expiry < today()))
    invalid(a, 'Choose an unexpired, unused voucher.', 'Hãy chọn phiếu còn hạn và chưa sử dụng.')
}
async function price(e: Env, a: Actor, inputs: z.infer<typeof line>[]) {
  const products: Sale[] = []
  const lines = []
  let subtotal = 0
  for (const input of inputs) {
    const item = await find(e, a, 'product', input.product_ref)
    if (products.some((p) => p.ref === item.ref))
      invalid(a, 'Combine quantities for the same product.', 'Hãy gộp số lượng của cùng một sản phẩm.')
    products.push(item)
    const amount = item.amount_vnd! * input.quantity
    subtotal += amount
    if (!Number.isSafeInteger(subtotal)) invalid(a, 'Reduce the quote total.', 'Hãy giảm tổng giá trị báo giá.')
    lines.push({
      product_ref: item.ref,
      name: item.name,
      quantity: input.quantity,
      price_vnd: item.amount_vnd,
      amount_vnd: amount,
    })
  }
  return { products, lines, subtotal }
}
export const quoteTools = {
  quotes_create: tool(
    'sales',
    'Quote an open deal with one product or up to 20 lines. Save fixed VND discounts and current unit prices.',
    {
      name: ref,
      deal_ref: ref,
      lines: z.array(line).min(1).max(20).optional(),
      product_ref: ref.optional(),
      quantity: z.number().int().positive().optional(),
      discount_vnd: money.default(0),
      voucher_ref: ref.optional(),
    },
    true,
    async (e, a, p) => {
      const deal = await find(e, a, 'deal', p.deal_ref)
      requireStatus(a, deal, 'open', 'qualified', 'proposal')
      if (p.lines ? p.product_ref || p.quantity : !p.product_ref)
        invalid(a, 'Use lines or a single product.', 'Chọn danh sách hoặc một sản phẩm.')
      const inputs = p.lines ?? [{ product_ref: p.product_ref!, quantity: p.quantity ?? 1 }]
      const { products, lines, subtotal } = await price(e, a, inputs)
      const voucher = p.voucher_ref ? await find(e, a, 'voucher', p.voucher_ref) : null
      if (voucher) checkVoucher(a, voucher)
      const credit = voucher?.amount_vnd ?? 0
      if (p.discount_vnd > subtotal || credit > subtotal - p.discount_vnd)
        invalid(
          a,
          credit > subtotal ? 'Choose a smaller voucher or remove it.' : `Use a discount of at most ${subtotal - credit} VND after the voucher.`,
          credit > subtotal ? 'Chọn phiếu nhỏ hơn hoặc bỏ phiếu.' : `Sau khi trừ phiếu, chiết khấu tối đa là ${(subtotal - credit).toLocaleString('vi-VN')} đ.`,
        )
      return add(e, a, 'quotes_create', {
        kind: 'quote',
        name: p.name,
        status: 'pending',
        parent: deal,
        amount: subtotal - p.discount_vnd - credit,
        dependencies: voucher ? [...products, voucher] : products,
        details: {
          lines,
          subtotal_vnd: subtotal,
          discount_vnd: p.discount_vnd,
          voucher_ref: voucher?.ref,
          voucher_vnd: credit,
        },
      })
    },
  ),
  quotes_decide: tool(
    'sales',
    'Record a decision. Acceptance wins the deal and redeems its voucher once. No message is sent.',
    { quote_ref: ref, ...version, status: z.enum(['accepted', 'declined']) },
    true,
    async (e, a, p) => {
      const quote = await find(e, a, 'quote', p.quote_ref, p.expected_version)
      requireStatus(a, quote, 'pending')
      if (p.status === 'declined') return change(e, a, 'quotes_decide', quote, { status: p.status })
      const deal = await find(e, a, 'deal', quote.parent_ref!)
      if (deal.ref !== quote.parent_ref) missing(a)
      requireStatus(a, deal, 'open', 'qualified', 'proposal')
      const dependencies = [deal]
      const voucherRef = JSON.parse(quote.details).voucher_ref
      if (voucherRef) {
        const voucher = await find(e, a, 'voucher', voucherRef)
        if (voucher.ref !== voucherRef) missing(a)
        checkVoucher(a, voucher)
        dependencies.push(voucher)
      }
      // The quote CAS checks the exact versions of these rows before either
      // transition. The database batch serializes both against other writers.
      const after = dependencies.flatMap((r) => {
        const status = r.kind === 'deal' ? 'won' : 'redeemed'
        return [
          e.DB.prepare(
            'UPDATE sales_records SET status=?,version=version+1,updated_at=? WHERE org_id=? AND id=? AND version=?',
          ).bind(status, new Date().toISOString(), a.orgId, r.ref, r.version),
          history(e, a, r.ref, r.version + 1, 'quotes_decide', status),
        ]
      })
      return change(e, a, 'quotes_decide', quote, { status: p.status, dependencies, after })
    },
  ),
}
