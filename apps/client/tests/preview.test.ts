import assert from 'node:assert/strict'
import { once } from 'node:events'
import { test } from 'node:test'

import { createPreviewServer } from '../scripts/preview.js'

await test('the preview serves only the login page and its assets', async (context) => {
  const server = createPreviewServer()
  context.after(() => {
    server.close()
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  assert.ok(address && typeof address === 'object')
  const origin = `http://127.0.0.1:${String(address.port)}`
  for (const [path, type] of Object.entries({
    '/': 'text/html',
    '/css/global.css': 'text/css',
    '/css/components.css': 'text/css',
    '/js/main.js': 'text/javascript',
  })) {
    const response = await fetch(origin + path)
    assert.equal(response.status, 200, path)
    assert.equal(response.headers.get('content-type'), type + '; charset=utf-8')
    assert.ok((await response.text()).length > 0)
  }
  for (const path of [
    '/.env',
    '/server/.env',
    '/apps/server/.env',
    '/src/pages/login.html',
    '/package.json',
  ]) {
    assert.equal((await fetch(origin + path)).status, 404, path)
  }
  assert.equal((await fetch(origin, { method: 'POST' })).status, 404)
})
