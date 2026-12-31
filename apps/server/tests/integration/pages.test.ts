import assert from 'node:assert/strict'
import { once } from 'node:events'
import { test } from 'node:test'

import { createAppServer } from '../../src/app.js'

await test('public pages and assets share the API origin', async (context) => {
  const server = createAppServer()
  context.after(() => {
    server.close()
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  assert.ok(address && typeof address === 'object')
  const origin = `http://127.0.0.1:${String(address.port)}`

  await context.test('home redirects to the login document', async () => {
    const home = await fetch(origin, { redirect: 'manual' })
    assert.equal(home.status, 302)
    assert.equal(home.headers.get('location'), '/login')
    const login = await fetch(origin + '/login?from=home')
    assert.equal(login.status, 200)
    assert.equal(login.headers.get('content-type'), 'text/html; charset=utf-8')
    assert.match(login.headers.get('content-security-policy') ?? '', /script-src 'self';/)
    const html = await login.text()
    assert.match(html, /<h1[^>]*>Sign in<\/h1>/)
    assert.match(html, /src="\/js\/login\.js"/)
    assert.match(html, /<\/html>\s*$/)
  })

  await context.test('approved styles and compiled modules have explicit types', async () => {
    for (const [path, type] of Object.entries({
      '/css/global.css': 'text/css',
      '/css/components.css': 'text/css',
      '/js/main.js?v=1': 'text/javascript',
      '/js/theme.js': 'text/javascript',
      '/js/settings.js': 'text/javascript',
      '/js/locales/en.json': 'application/json',
      '/js/locales/ka.json': 'application/json',
      '/js/locales/ru.json': 'application/json',
      '/js/i18n.js': 'text/javascript',
      '/js/language.js': 'text/javascript',
      '/js/config/languages.config.js': 'text/javascript',
      '/js/config/theme.config.js': 'text/javascript',
      '/images/market.svg': 'image/svg+xml',
      '/js/register.js': 'text/javascript',
      '/js/api.js': 'text/javascript',
      '/js/login.js': 'text/javascript',
      '/js/account.js': 'text/javascript',
      '/js/shared/constants/api-errors.constants.js': 'text/javascript',
      '/js/config/api-routes.config.js': 'text/javascript',
    })) {
      const response = await fetch(origin + path)
      assert.equal(response.status, 200, path)
      assert.equal(response.headers.get('content-type'), type + '; charset=utf-8')
      assert.equal(response.headers.get('x-content-type-options'), 'nosniff')
      assert.ok((await response.text()).length > 0)
    }
  })

  await context.test('unknown pages and private paths return only the missing page', async () => {
    const missing = await fetch(origin + '/404')
    assert.equal(missing.status, 404)
    assert.equal(missing.headers.get('content-type'), 'text/html; charset=utf-8')
    assert.match(missing.headers.get('content-security-policy') ?? '', /script-src 'self';/)
    const html = await missing.text()
    assert.match(html, /<h1 data-i18n="missing">Page not found<\/h1>/)

    for (const path of [
      '/unknown',
      '/.env',
      '/apps/server/.env',
      '/shared/public-assets/dist/config/public-assets.config.js',
      '/shared/public-assets/src/config/public-assets.config.ts',
      '/dist/js/main.js',
      '/src/pages/register.html',
      '/src/pages/login.html',
      '/market.html',
      '/pages/market.html',
      '/src/pages/market.html',
      '/apps/client/src/pages/market.html',
      '/js/main.ts',
      '/css/..%2F..%2Fserver%2F.env',
      '/package.json',
    ]) {
      const response = await fetch(origin + path)
      assert.equal(response.status, 404, path)
      assert.equal(await response.text(), html, path)
    }
  })

  await context.test('API errors stay JSON and page routes reject writes', async () => {
    for (const path of ['/api', '/api?x=1', '/api/unknown']) {
      const response = await fetch(origin + path)
      assert.equal(response.status, 404)
      assert.deepEqual(await response.json(), { error: { code: 'NOT_FOUND' } })
    }

    const response = await fetch(origin + '/login', { method: 'POST' })
    assert.equal(response.status, 405)
    assert.equal(response.headers.get('allow'), 'GET')
  })
})
