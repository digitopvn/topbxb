import assert from 'node:assert/strict'
import test from 'node:test'
import { salesQuote } from '../src/ui/sales-quote.js'

const check = new Function('t', 'cash', salesQuote + '\nreturn slQuoteCheck')(
  (vi: string) => vi,
  (value: number) => value.toLocaleString('vi-VN'),
)
const products = [
  { ref: 'audio', amount_vnd: 3_000_000 },
  { ref: 'staff', amount_vnd: 1_200_000 },
]
const lines = [
  { product_ref: 'audio', quantity: 2 },
  { product_ref: 'staff', quantity: 1 },
]

test('The preview shows a valid total only for positive, distinct, safely priced lines', () => {
  assert.deepEqual(check(lines, products, 100_000, 500_000), { subtotal: 7_200_000, amount: 6_600_000 })
  for (const quantity of [0, 0.1, -1, Number.MAX_SAFE_INTEGER]) {
    const error = check([lines[0], { ...lines[1], quantity }], products, 0, 0)
    assert.equal(error.i, 1)
    assert.ok(error.error)
    assert.equal(error.amount, undefined)
  }
  const duplicate = check([lines[0], lines[0]], products, 0, 0)
  assert.equal(duplicate.i, 1)
  assert.match(duplicate.error, /dòng 1/)
  assert.equal(duplicate.product, true)
})

test('The person knows which discount to fix and the exact limit after a voucher', () => {
  const over = check(lines, products, 7_000_000, 500_000)
  assert.equal(over.field, 'discount_vnd')
  assert.match(over.error, /6\.700\.000/)
  assert.equal(check(lines, products, 0, 7_200_001).field, 'voucher_ref')
  assert.equal(check(lines, products, 6_700_000, 500_000).amount, 0)
})
