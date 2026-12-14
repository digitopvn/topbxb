import { z } from 'zod'
import { assertAdmin } from '../shared.js'
import { invalid, ref, tool, version } from '../work/core.js'
import { add, change } from './records.js'
import { find, money } from './access.js'
import { today } from './quotes.js'

const archiveFields = { kind: z.enum(['product', 'voucher', 'tier', 'document']), ref, ...version }
function archive(archived: boolean) {
  const action = archived ? 'sales_archive' : 'sales_restore'
  return tool(
    'sales',
    archived
      ? 'Archive a catalog item or customer document. Existing quotes keep their prices.'
      : 'Restore an archived catalog item or customer document.',
    archiveFields,
    true,
    async (e, a, p) => {
      if (p.kind !== 'document') assertAdmin(a)
      const row = await find(e, a, p.kind, p.ref, p.expected_version, !archived)
      return change(e, a, action, row, { archived })
    },
  )
}
export const catalogTools = {
  products_create: tool(
    'sales',
    'Add a product or service to the price list. Use whole VND.',
    { name: ref, price_vnd: money },
    true,
    (e, a, p) =>
      add(e, a, 'products_create', { kind: 'product', name: p.name, amount: p.price_vnd, status: 'active' }),
  ),
  products_update: tool(
    'sales',
    'Update the price for new quotes. Existing quotes retain the original price.',
    { product_ref: ref, ...version, price_vnd: money },
    true,
    async (e, a, p) => {
      const product = await find(e, a, 'product', p.product_ref, p.expected_version)
      return change(e, a, 'products_update', product, { amount: p.price_vnd })
    },
  ),
  vouchers_create: tool(
    'sales',
    'Create a single-use voucher. Its optional expiry day includes that whole day in Vietnam.',
    { name: ref, amount_vnd: money.positive(), expires_on: z.iso.date().optional() },
    true,
    (e, a, p) => {
      if (p.expires_on && p.expires_on < today())
        invalid(a, 'Choose today or a later date.', 'Hãy chọn hôm nay hoặc một ngày sau đó.')
      return add(e, a, 'vouchers_create', {
        kind: 'voucher',
        name: p.name,
        amount: p.amount_vnd,
        status: 'active',
        details: { expires_on: p.expires_on },
      })
    },
  ),
  loyalty_tiers_create: tool(
    'sales',
    'Set a loyalty tier by minimum fulfilled spend. Use sales_summary with customer_ref to see the tier.',
    { name: ref, threshold_vnd: money },
    true,
    (e, a, p) =>
      add(e, a, 'loyalty_tiers_create', { kind: 'tier', name: p.name, amount: p.threshold_vnd, status: 'active' }),
  ),
}
export const archiveTools = {
  sales_archive: archive(true),
  sales_restore: archive(false),
}
