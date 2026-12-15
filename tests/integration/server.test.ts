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
  const response = await fetch(`http://127.0.0.1:${String(address.port)}/unknown`)
  assert.equal(response.status, 404)
})
