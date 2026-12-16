import assert from 'node:assert/strict'
import { once } from 'node:events'
import { test } from 'node:test'

import { createAppServer } from '../../src/server.js'

await test('an unknown route returns HTTP 404', async (context) => {
  const server = createAppServer()
  context.after(() => {
    server.close()
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  assert.ok(address && typeof address === 'object')
  const origin = `http://127.0.0.1:${String(address.port)}`
  const response = await fetch(origin + '/unknown')
  assert.equal(response.status, 404)
  const missing = await fetch(origin + '/api/unknown')
  assert.equal(missing.status, 404)
  assert.equal(missing.headers.get('content-type'), 'application/json; charset=utf-8')
  assert.equal(missing.headers.has('allow'), false)
  assert.deepEqual(await missing.json(), { error: { code: 'NOT_FOUND' } })
})
