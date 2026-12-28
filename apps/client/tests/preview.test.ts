import assert from 'node:assert/strict'
import { once } from 'node:events'
import { test } from 'node:test'

import { createPreviewServer } from '../scripts/preview.js'

await test('the preview serves the login and missing pages and their approved assets', async (context) => {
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
    '/login': 'text/html',
    '/register': 'text/html',
    '/market': 'text/html',
    '/js/account.js': 'text/javascript',
    '/images/market.svg': 'image/svg+xml',
    '/js/login.js': 'text/javascript',
    '/js/register.js': 'text/javascript',
    '/js/api.js': 'text/javascript',
    '/css/global.css': 'text/css',
    '/css/components.css': 'text/css',
    '/js/main.js': 'text/javascript',
  })) {
    const response = await fetch(origin + path)
    assert.equal(response.status, 200, path)
    assert.equal(response.headers.get('content-type'), type + '; charset=utf-8')
    assert.ok((await response.text()).length > 0)
  }
  const account = await fetch(origin + '/api/auth/me')
  assert.deepEqual(await account.json(), { id: 'preview', email: 'preview@example.com' })
  const logout = await fetch(origin + '/api/auth/logout', { method: 'POST' })
  assert.equal(logout.status, 204)
  const missing = await fetch(origin + '/404')
  assert.equal(missing.status, 404)
  assert.equal(missing.headers.get('content-type'), 'text/html; charset=utf-8')
  const html = await missing.text()
  assert.match(html, /<title>[^<]*Page not found[^<]*<\/title>/)
  assert.match(html, /<h1>Page not found<\/h1>/)
  assert.match(html, /<a [^>]*href="\/">Back to home<\/a>/)
  for (const path of [
    '/.env',
    '/server/.env',
    '/apps/server/.env',
    '/src/pages/login.html',
    '/src/pages/market.html',
    '/api/auth/logout',
    '/src/pages/404.html',
    '/package.json',
  ]) {
    assert.equal((await fetch(origin + path)).status, 404, path)
  }
  assert.equal((await fetch(origin, { method: 'POST' })).status, 404)
})
