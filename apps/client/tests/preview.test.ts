import assert from 'node:assert/strict'
import { once } from 'node:events'
import { test } from 'node:test'

import { apiRoutes } from '../src/config/api-routes.config.js'
import { createPreviewServer } from '../scripts/preview.js'

await test('the client uses the public authentication endpoints', () => {
  assert.deepEqual(apiRoutes.auth, {
    register: '/api/auth/register',
    login: '/api/auth/login',
    logout: '/api/auth/logout',
    me: '/api/auth/me',
  })
})

await test('the preview serves the pages, form actions and approved assets', async (context) => {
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
    '/js/shared/constants/api-errors.constants.js': 'text/javascript',
    '/js/config/api-routes.config.js': 'text/javascript',
    '/css/global.css': 'text/css',
    '/css/components.css': 'text/css',
    '/js/main.js': 'text/javascript',
    '/js/theme.js': 'text/javascript',
    '/js/settings.js': 'text/javascript',
    '/js/locales/en.json': 'application/json',
    '/js/locales/ka.json': 'application/json',
    '/js/locales/ru.json': 'application/json',
    '/js/i18n.js': 'text/javascript',
    '/js/language.js': 'text/javascript',
    '/js/config/languages.config.js': 'text/javascript',
    '/js/config/theme.config.js': 'text/javascript',
  })) {
    const response = await fetch(origin + path)
    assert.equal(response.status, 200, path)
    assert.equal(response.headers.get('content-type'), type + '; charset=utf-8')
    assert.ok((await response.text()).length > 0)
  }

  for (const page of ['login', 'register'] as const) {
    const html = await (await fetch(origin + '/' + page)).text()
    const form = html.match(/<form\b[^>]*>/)?.[0]
    assert.ok(form)
    assert.match(form, /method="post"/)
    assert.equal(form.match(/action="([^"]+)"/)?.[1], apiRoutes.auth[page])
  }

  const account = await fetch(origin + '/api/auth/me')
  assert.deepEqual(await account.json(), { id: 'preview', email: 'preview@example.com' })
  const endpoint = origin + '/api/preferences'
  const defaults = { theme: 'system', language: 'en' }
  assert.deepEqual(await (await fetch(endpoint)).json(), defaults)
  const updated = await fetch(endpoint, { method: 'PATCH', body: '{"language":"ka"}' })
  assert.deepEqual(await updated.json(), { theme: 'system', language: 'ka' })
  assert.equal(
    (await fetch(endpoint, { method: 'PATCH', body: '{"theme":"invalid"}' })).status,
    400,
  )
  const logout = await fetch(origin + '/api/auth/logout', { method: 'POST' })
  assert.equal(logout.status, 204)
  assert.deepEqual(await (await fetch(endpoint)).json(), defaults)
  const missing = await fetch(origin + '/404')
  assert.equal(missing.status, 404)
  assert.equal(missing.headers.get('content-type'), 'text/html; charset=utf-8')
  const html = await missing.text()
  assert.match(html, /<title data-i18n="missingTitle">[^<]*Page not found[^<]*<\/title>/)
  assert.match(html, /<h1 data-i18n="missing">Page not found<\/h1>/)
  assert.match(html, /<a [^>]*href="\/">Back to home<\/a>/)

  for (const path of [
    '/.env',
    '/server/.env',
    '/apps/server/.env',
    '/dist/scripts/config/preview.config.js',
    '/dist/scripts/config/preview-assets.config.js',
    '/shared/public-assets/dist/config/public-assets.config.js',
    '/shared/public-assets/src/config/public-assets.config.ts',
    '/dist/js/main.js',
    '/src/pages/register.html',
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
