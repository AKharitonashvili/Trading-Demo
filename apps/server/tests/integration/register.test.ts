import assert from 'node:assert/strict'
import { once } from 'node:events'
import { test } from 'node:test'

import { createAppServer } from '../../src/app.js'
import { createRouter } from '../../src/core/http/http.router.js'
import { createTestSchema } from '../helpers/db.js'
import { createUsersRepository } from '../../src/modules/auth/repositories/users.repository.js'
import { migrate } from '../../src/infrastructure/database/postgres/migration.runner.js'
import { registerAuthRoutes } from '../../src/modules/auth/auth.routes.js'
import type { UsersRepository } from '../../src/modules/auth/models/repositories.model.js'
import { verifyPassword } from '../../src/modules/auth/services/password.service.js'

const origin = 'https://demo.example'
const email = 'alex@example.com'
const password = 'TestAccount42'

async function startRegistration(users?: UsersRepository, behindRender = false) {
  const router = createRouter()
  registerAuthRoutes(router, {
    users,
    sessions: undefined,
    behindRender,
    secureCookie: behindRender,
  })
  const server = createAppServer(origin, router)
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  assert.ok(address && typeof address === 'object')
  const url = `http://127.0.0.1:${String(address.port)}/api/auth/register`
  function post(body: unknown, headers: Record<string, string> = {}) {
    return fetch(url, {
      method: 'POST',
      headers: { origin, 'content-type': 'application/json', ...headers },
      body: JSON.stringify(body),
    })
  }

  return { server, post }
}

await test('registration validates origin and credentials and ignores direct forwarded headers', async (context) => {
  const { server, post } = await startRegistration()
  context.after(() => {
    server.close()
  })
  assert.equal((await post({}, { origin: 'https://other.example' })).status, 403)

  for (const body of [null, {}, { email: 'bad', password }, { email, password: 'short' }]) {
    const result = await post(body)
    assert.equal(result.status, 400)
    assert.deepEqual(await result.json(), { error: { code: 'INVALID_INPUT' } })
  }

  assert.equal((await post({ email, password })).status, 503)
  const blocked = await post({ email, password }, { 'x-forwarded-for': '192.0.2.1' })
  assert.equal(blocked.status, 429)
  assert.ok(Number(blocked.headers.get('retry-after')) > 0)
})

await test('Render uses the final forwarded address and ignores a supplied prefix', async (context) => {
  const { server, post } = await startRegistration(undefined, true)
  context.after(() => {
    server.close()
  })

  for (let attempt = 0; attempt < 5; attempt += 1) {
    assert.equal((await post({}, { 'x-forwarded-for': '192.0.2.1' })).status, 400)
  }

  assert.equal((await post({}, { 'x-forwarded-for': '192.0.2.2, 192.0.2.1' })).status, 429)
  assert.equal((await post({}, { 'x-forwarded-for': '192.0.2.2' })).status, 400)
})

await test('concurrent registrations store one hash and issue no session', async (context) => {
  if (process.env.DATABASE_URL === undefined && process.env.TEST_DATABASE_URL === undefined) {
    context.skip('Set both database URLs to test registration.')

    return
  }

  const { pool, schema, target } = await createTestSchema(context)
  await migrate(pool, undefined, schema)
  const users = createUsersRepository(pool, schema)
  const { server, post } = await startRegistration(users)
  context.after(() => {
    server.close()
  })
  const results = await Promise.all([
    post({ email, password }),
    post({ email: ' Alex@EXAMPLE.com ', password }),
  ])
  assert.deepEqual(
    results.map((result) => result.status).sort((a, b) => a - b),
    [201, 409],
  )

  for (const result of results) {
    assert.equal(result.headers.get('set-cookie'), null)
    assert.equal(result.headers.get('cache-control'), 'no-store')

    if (result.status === 201) {
      assert.equal(await result.text(), '')
    } else {
      assert.deepEqual(await result.json(), { error: { code: 'EMAIL_IN_USE' } })
    }
  }

  assert.equal((await pool.query(`SELECT id FROM ${target}.users`)).rowCount, 1)
  const stored = await users.findCredentialsByEmail(email)
  assert.ok(stored)
  assert.equal(await verifyPassword(password, stored.passwordHash), true)
})
