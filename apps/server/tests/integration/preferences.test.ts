import assert from 'node:assert/strict'
import { once } from 'node:events'
import { test } from 'node:test'

import { createAppServer } from '../../src/app.js'
import { createPreferencesRepository } from '../../src/modules/preferences/repositories/preferences.repository.js'
import { createRouter } from '../../src/core/http/http.router.js'
import { createSessionService } from '../../src/modules/auth/services/session.service.js'
import { createSessionsRepository } from '../../src/modules/auth/repositories/sessions.repository.js'
import { createTestSchema } from '../helpers/db.js'
import { createUsersRepository } from '../../src/modules/auth/repositories/users.repository.js'
import { migrate } from '../../src/infrastructure/database/postgres/migration.runner.js'
import { registerPreferencesRoutes } from '../../src/modules/preferences/preferences.routes.js'

const skip = process.env.DATABASE_URL === undefined && process.env.TEST_DATABASE_URL === undefined

await test('authenticated preferences API', { skip }, async (context) => {
  const { pool, schema } = await createTestSchema(context)
  await migrate(pool, undefined, schema)
  const users = createUsersRepository(pool, schema)
  const first = await users.create('first@example.com', 'fixture-hash')
  const second = await users.create('second@example.com', 'fixture-hash')
  assert.ok(first && second)
  let now = Date.now()
  const sessions = createSessionService(createSessionsRepository(pool, schema), () => now)
  const active = await sessions.issue(first.id)
  const passive = await sessions.issue(second.id)
  const firstCookie = 'session=' + active.token
  const secondCookie = 'session=' + passive.token
  const router = createRouter()
  registerPreferencesRoutes(router, {
    sessions,
    preferences: createPreferencesRepository(pool, schema),
  })
  const origin = 'http://localhost'
  const server = createAppServer(origin, router, sessions)
  context.after(() => {
    server.close()
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  assert.ok(address && typeof address === 'object')
  const url = `http://127.0.0.1:${String(address.port)}/api/preferences`
  const get = (cookie: string) => fetch(url, { headers: { cookie } })
  const patch = (cookie: string, body: unknown, requestOrigin = origin) =>
    fetch(url, {
      method: 'PATCH',
      headers: { cookie, origin: requestOrigin, 'content-type': 'application/json' },
      body: JSON.stringify(body),
    })

  async function expectJson(response: Response, status: number, body: object) {
    assert.equal(response.status, status)
    assert.equal(response.headers.get('cache-control'), 'no-store')
    assert.deepEqual(await response.json(), body)
  }

  const defaults = { theme: 'system', language: 'en' }
  const unauthorized = { error: { code: 'UNAUTHORIZED' } }
  now += 6 * 60_000

  await context.test('guests and foreign writes are rejected', async () => {
    await expectJson(await get(''), 401, unauthorized)
    await expectJson(await patch('', { theme: 'dark' }), 401, unauthorized)
    await expectJson(await patch(firstCookie, { theme: 'dark' }, 'https://other.example'), 403, {
      error: { code: 'INVALID_ORIGIN' },
    })
  })

  await context.test(
    'invalid patches cannot change settings or select another account',
    async () => {
      for (const body of [
        null,
        [],
        {},
        'dark',
        { language: null },
        { theme: ['dark'] },
        { theme: 'auto' },
        { language: 'fr', theme: 'dark' },
        { theme: 'light', userId: first.id },
      ]) {
        await expectJson(await patch(secondCookie, body), 400, { error: { code: 'INVALID_INPUT' } })
      }
    },
  )

  await context.test('partial changes persist for the signed-in user only', async () => {
    await expectJson(await get(firstCookie), 200, defaults)
    await expectJson(await patch(firstCookie, { language: 'ka' }), 200, {
      theme: 'system',
      language: 'ka',
    })
    const saved = { theme: 'dark', language: 'ka' }
    await expectJson(await patch(firstCookie, { theme: 'dark' }), 200, saved)
    await expectJson(await get(firstCookie), 200, saved)
    await expectJson(await get(secondCookie), 200, defaults)
  })

  await context.test('only valid updates refresh idle expiry', async () => {
    now = passive.expiresAt.getTime()
    await expectJson(await get(secondCookie), 401, unauthorized)
    await expectJson(await patch(secondCookie, defaults), 401, unauthorized)
    await expectJson(await patch(firstCookie, defaults), 200, defaults)
  })
})
