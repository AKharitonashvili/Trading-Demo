import assert from 'node:assert/strict'
import { test } from 'node:test'

import { createRouter } from '../../src/core/http/http.router.js'

await test('matches the exact path and method independently of query parameters', () => {
  const router = createRouter()
  const read = () => undefined
  const update = () => undefined
  router.get('/api/preferences', read)
  router.patch('/api/preferences', update)

  assert.deepEqual(router.match('GET', '/api/preferences?next=/other?x=1'), {
    path: '/api/preferences',
    handler: read,
  })
  assert.deepEqual(router.match('PATCH', '/api/preferences'), {
    path: '/api/preferences',
    handler: update,
  })
  assert.deepEqual(router.match('POST', '/api/preferences?x=1'), {
    path: '/api/preferences',
    status: 405,
    code: 'METHOD_NOT_ALLOWED',
    allow: 'GET, PATCH',
  })
})

await test('similar paths and query values cannot select a registered route', () => {
  const router = createRouter()
  router.get('/api/health', () => undefined)

  for (const path of ['/api/health/', '/api/healthcheck', '/api/Health', '/?next=/api/health']) {
    assert.deepEqual(router.match('GET', path), { path: null, status: 404, code: 'NOT_FOUND' })
  }
})

await test('duplicate registrations fail without replacing the original handler', () => {
  const router = createRouter()
  const login = () => undefined
  router.post('/api/auth/login', login)
  assert.throws(() => {
    router.post('/api/auth/login', () => undefined)
  }, /Duplicate route/)
  assert.deepEqual(router.match('POST', '/api/auth/login'), {
    path: '/api/auth/login',
    handler: login,
  })
})
