import assert from 'node:assert/strict'
import { once } from 'node:events'
import type { TestContext } from 'node:test'

import { createAppServer } from '../../src/app.js'
import { createRouter } from '../../src/core/http/http.router.js'
import { createSessionService } from '../../src/modules/auth/services/session.service.js'
import { createSessionsRepository } from '../../src/modules/auth/repositories/sessions.repository.js'
import { createTestSchema } from './db.js'
import { createUsersRepository } from '../../src/modules/auth/repositories/users.repository.js'
import { hashPassword } from '../../src/modules/auth/services/password.service.js'
import { migrate } from '../../src/infrastructure/database/postgres/migration.runner.js'
import { registerAuthRoutes } from '../../src/modules/auth/auth.routes.js'

export const email = 'alex@example.com'
export const password = 'TestAccount42'
export const skip =
  process.env.DATABASE_URL === undefined && process.env.TEST_DATABASE_URL === undefined
export const hour = 60 * 60 * 1000

export async function startLogin(context: TestContext, secureCookie = false) {
  const { pool, schema, target } = await createTestSchema(context)
  await migrate(pool, undefined, schema)
  const users = createUsersRepository(pool, schema)
  const user = await users.create(email, await hashPassword(password))
  assert.ok(user)
  let now = Date.now()
  const sessions = createSessionService(createSessionsRepository(pool, schema), () => now)
  const router = createRouter()
  registerAuthRoutes(router, { users, sessions, behindRender: false, secureCookie })
  const origin = secureCookie ? 'https://demo.example' : 'http://localhost'
  const server = createAppServer(origin, router, sessions)
  context.after(() => {
    server.close()
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  assert.ok(address && typeof address === 'object')
  const base = `http://127.0.0.1:${String(address.port)}/api/auth/`
  function post(body: unknown, path = 'login', requestOrigin = origin) {
    return fetch(base + path, {
      method: 'POST',
      headers: { origin: requestOrigin, 'content-type': 'application/json' },
      body: JSON.stringify(body),
    })
  }
  function me(cookie?: string) {
    return fetch(base + 'me', { headers: cookie ? { cookie } : {} })
  }
  function advance(ms: number) {
    now += ms
  }

  return { base, origin, post, me, advance, user, pool, target, sessions }
}
