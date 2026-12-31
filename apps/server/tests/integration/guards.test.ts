import assert from 'node:assert/strict'
import { once } from 'node:events'
import { test } from 'node:test'

import { createAppServer } from '../../src/app.js'
import { createRouter } from '../../src/core/http/http.router.js'
import { createSessionService } from '../../src/modules/auth/services/session.service.js'
import { createSessionsRepository } from '../../src/modules/auth/repositories/sessions.repository.js'
import { createTestSchema } from '../helpers/db.js'
import { createUsersRepository } from '../../src/modules/auth/repositories/users.repository.js'
import { migrate } from '../../src/infrastructure/database/postgres/migration.runner.js'
import { registerAuthRoutes } from '../../src/modules/auth/auth.routes.js'

const skip = process.env.DATABASE_URL === undefined && process.env.TEST_DATABASE_URL === undefined

await test('page redirects and API access follow the same session', { skip }, async (context) => {
  const { pool, schema } = await createTestSchema(context)
  await migrate(pool, undefined, schema)
  const users = createUsersRepository(pool, schema)
  const email = 'guest@example.com'
  const user = await users.create(email, 'unused')
  assert.ok(user)
  let now = Date.now()
  const sessions = createSessionService(createSessionsRepository(pool, schema), () => now)
  const router = createRouter()
  registerAuthRoutes(router, { users, sessions, behindRender: false, secureCookie: false })
  const server = createAppServer('http://localhost', router, sessions)
  context.after(() => {
    server.close()
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  assert.ok(address && typeof address === 'object')
  const origin = 'http://127.0.0.1:' + String(address.port)

  async function checkAccess(cookie: string, signedIn: boolean) {
    const options = { headers: cookie ? { cookie } : {}, redirect: 'manual' } as const

    for (const path of ['/', '/login', '/register', '/market']) {
      const response = await fetch(origin + path + '?next=https://other.example', options)
      assert.equal(response.headers.get('cache-control'), 'no-store', path)
      const visible = signedIn ? path === '/market' : path === '/login' || path === '/register'

      if (!visible) {
        assert.equal(response.status, 302, path)
        assert.equal(response.headers.get('location'), signedIn ? '/market' : '/login')
        assert.equal(await response.text(), '')
        continue
      }

      assert.equal(response.status, 200, path)
      assert.equal(response.headers.get('content-type'), 'text/html; charset=utf-8')

      if (signedIn) {
        assert.equal(response.headers.get('x-robots-tag'), 'noindex, nofollow')
        assert.match(response.headers.get('content-security-policy') ?? '', /script-src 'self'/)
        const html = await response.text()
        assert.match(html, /<h1 data-i18n="market">Market<\/h1>/)
        assert.match(html, /src="\/js\/account\.js"/)
        assert.match(html, /<button data-i18n="signOut" id="logout"[^>]*>\s*Sign out\s*<\/button>/)
        assert.ok(!html.includes(email))
      }
    }

    for (const path of ['/404', '/missing?test=1']) {
      const response = await fetch(origin + path, options)
      assert.equal(response.status, 404)
      assert.equal(response.headers.get('cache-control'), 'no-store')
      const html = await response.text()
      assert.ok(html.includes(signedIn ? 'data-settings="account"' : 'data-settings="guest"'))
      assert.ok(!html.includes(email))
      assert.ok(!html.includes('session='))
    }

    const me = await fetch(origin + '/api/auth/me', options)
    assert.equal(me.headers.get('location'), null)
    assert.equal(me.status, signedIn ? 200 : 401)
    assert.deepEqual(await me.json(), signedIn ? user : { error: { code: 'UNAUTHORIZED' } })
  }

  await checkAccess('', false)
  await checkAccess('session=invalid', false)
  const { token, expiresAt } = await sessions.issue(user.id)
  const cookie = 'session=' + token
  await checkAccess(cookie + '; ' + cookie, false)
  now = expiresAt.getTime() - 1
  await checkAccess(cookie, true)
  now += 1
  await checkAccess(cookie, false)
  const other = await sessions.issue(user.id)
  const session = await sessions.resolve(other.token)
  assert.ok(session)
  const lookup = context.mock.method(users, 'findById', () => Promise.resolve(null))
  const missing = await fetch(origin + '/api/auth/me', {
    headers: { cookie: 'session=' + other.token },
  })
  assert.equal(missing.status, 401)
  assert.deepEqual(await missing.json(), { error: { code: 'UNAUTHORIZED' } })
  lookup.mock.restore()
  await sessions.revoke(session.tokenDigest)
  await checkAccess('session=' + other.token, false)
})

await test('account lookup reports unavailable session storage', async (context) => {
  const router = createRouter()
  registerAuthRoutes(router, {
    users: undefined,
    sessions: undefined,
    behindRender: false,
    secureCookie: false,
  })
  const server = createAppServer('http://localhost', router)
  context.after(() => {
    server.close()
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  assert.ok(address && typeof address === 'object')
  const result = await fetch(`http://127.0.0.1:${String(address.port)}/api/auth/me`, {
    headers: { cookie: 'session=example' },
  })
  assert.equal(result.status, 503)
  assert.deepEqual(await result.json(), { error: { code: 'SERVICE_UNAVAILABLE' } })
})
