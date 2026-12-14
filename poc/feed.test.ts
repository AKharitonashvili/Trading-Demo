import assert from 'node:assert/strict'
import { test } from 'node:test'

import { parseHistory, parseUpdates } from './feed.js'

const row = {
  symbol: 'BTC/USD',
  interval: 1,
  interval_begin: '2026-12-14T18:11:00Z',
  open: 100,
  high: 102,
  low: 99,
  close: 101,
}
const update = { channel: 'ohlc', type: 'update', data: [row] }

await test('REST seconds and live UTC timestamps identify the same minute', () => {
  const history = parseHistory({
    error: [],
    result: { last: 123, XXBTZUSD: [[1797271860, '100', '102', '99', '101']] },
  })
  assert.deepEqual(parseUpdates(update), [{ pair: 'BTC/USD', bar: history[0] }])
})

await test('only fresh trades count toward the live check', () => {
  assert.deepEqual(parseUpdates({ ...update, type: 'snapshot' }), [])
  assert.deepEqual(parseUpdates({ channel: 'heartbeat' }), [])
  assert.throws(() => parseUpdates({ success: false }), /rejected/)
})

await test('rejects unsupported intervals, invalid candles and exchange errors', () => {
  assert.throws(() => parseUpdates({ ...update, data: [{ ...row, interval: 5 }] }))
  assert.throws(() => parseUpdates({ ...update, data: [{ ...row, high: 90 }] }))
  assert.throws(() => parseHistory({ error: ['Rate limited'] }))
  assert.throws(() => parseHistory({ error: [], result: { last: 123 } }))
})
