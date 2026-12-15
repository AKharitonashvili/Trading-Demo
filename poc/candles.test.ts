import assert from 'node:assert/strict'
import { test } from 'node:test'

import { history, next, update } from './candles.js'

await test('the replay covers one hour, updates the same candle and starts the next minute', () => {
  assert.equal(history.length, 60)
  const [start] = history[0]
  for (const [index, [time]] of history.entries()) {
    assert.equal(time, start + index * 60)
  }
  const last = history.at(-1)
  assert.ok(last)
  assert.equal(update[0], last[0])
  assert.equal(update[1], last[1])
  assert.notEqual(update[4], last[4])
  assert.equal(next[0], update[0] + 60)
})
