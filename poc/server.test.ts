import assert from 'node:assert/strict'
import { once } from 'node:events'
import { test } from 'node:test'

import { createProbe } from './server.js'

await test('health checks query on every request and recover after an outage', async (t) => {
  let calls = 0
  const server = createProbe(() => {
    if (++calls === 1) {
      return Promise.reject(new Error('private database details'))
    }
    return Promise.resolve(calls > 2)
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => {
    server.close()
  })
  const address = server.address()
  assert.ok(address && typeof address === 'object')
  const base = `http://127.0.0.1:${String(address.port)}`
  const url = base + '/api/health'
  assert.equal((await fetch(base)).status, 404)
  assert.equal((await fetch(url, { method: 'POST' })).status, 405)
  assert.equal(calls, 0)

  for (const status of [503, 503, 200]) {
    const response = await fetch(url)
    assert.equal(response.status, status)
    assert.equal(response.headers.get('cache-control'), 'no-store')
    assert.deepEqual(
      await response.json(),
      status === 200
        ? { status: 'ok', database: 'connected' }
        : { status: 'unavailable', database: 'disconnected' },
    )
  }
})
