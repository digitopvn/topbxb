import assert from 'node:assert/strict'
import test from 'node:test'
import { deweeActions } from '../src/ui/dewee-actions.js'

const { dwShrink, dwShape } = new Function(`${deweeActions}; return {dwShrink,dwShape}`)()

test('Chat action results stay small enough to reach the agent', () => {
  const items = Array.from({ length: 50 }, (_, n) => ({ ref: 'r' + n, title: 'Chuẩn bị tiệc '.repeat(8) }))
  const result = dwShrink({ ok: true, data: { items, next_cursor: 'c' } })
  assert.ok(JSON.stringify(result).length <= 3500)
  assert.ok(result.data.items.length > 1)
  assert.equal(result.data.of, 50)
  assert.equal(result.data.next_cursor, undefined)
  assert.ok(JSON.stringify(dwShrink({ ok: true, data: { note: '"'.repeat(9000) } })).length <= 4000)
  assert.deepEqual(dwShrink({ ok: true }), { ok: true })
  assert.deepEqual(dwShape({ properties: { status: { type: 'string', enum: ['a', 'b'] }, idempotency_key: {} } }).fields, { status: 'a|b' })
})
