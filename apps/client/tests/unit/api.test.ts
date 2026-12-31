import assert from 'node:assert/strict'
import type { HealthResponse } from '@trading-demo/contracts'
import { test } from 'node:test'

import { api } from '../../src/api.js'

await test('GET requests JSON from the same origin without a request body', async (context) => {
  const health: HealthResponse = { status: 'ok' }
  const stub = context.mock.method(globalThis, 'fetch', () =>
    Promise.resolve(Response.json(health)),
  )
  assert.deepEqual(await api.get('/api/health?check=1'), { ok: true, status: 200, data: health })
  const [path, options] = stub.mock.calls[0]?.arguments ?? []
  assert.equal(path, '/api/health?check=1')
  assert.ok(options)
  assert.equal(options.method, 'GET')
  assert.equal(options.body, undefined)
  assert.equal(options.mode, 'same-origin')
  assert.equal(options.credentials, 'same-origin')
  assert.equal(options.redirect, 'error')
  assert.deepEqual(options.headers, { Accept: 'application/json' })
})

await test('POST and PATCH send JSON and leave cookies to the browser', async (context) => {
  const stub = context.mock.method(globalThis, 'fetch', () =>
    Promise.resolve(new Response(null, { status: 201 })),
  )
  const input = { email: 'alex@example.com' }
  assert.deepEqual(await api.post('/api/auth/register', input), {
    ok: true,
    status: 201,
    data: null,
  })
  stub.mock.mockImplementation(() =>
    Promise.resolve(Response.json({ theme: 'dark', language: 'en' })),
  )
  assert.deepEqual(await api.patch('/api/preferences', { theme: 'dark' }), {
    ok: true,
    status: 200,
    data: { theme: 'dark', language: 'en' },
  })
  stub.mock.mockImplementation(() => Promise.resolve(new Response(null, { status: 204 })))
  assert.deepEqual(await api.post('/api/auth/logout'), { ok: true, status: 204, data: null })
  const requests = stub.mock.calls.map(({ arguments: [, options] }) => {
    assert.ok(options)
    assert.equal(options.credentials, 'same-origin')
    assert.equal(options.mode, 'same-origin')
    assert.equal(options.redirect, 'error')
    assert.deepEqual(options.headers, {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    })

    return [options.method, options.body]
  })
  assert.deepEqual(requests, [
    ['POST', JSON.stringify(input)],
    ['PATCH', '{"theme":"dark"}'],
    ['POST', '{}'],
  ])
})

await test('external and non-API targets are rejected before sending data', async (context) => {
  const stub = context.mock.method(globalThis, 'fetch', () => Promise.resolve(Response.json({})))

  for (const path of [
    'https://other.example/api/auth',
    '//other.example/api',
    '/api/%2e%2e/login',
    '/login',
  ]) {
    const result = await api.post(path, { email: 'alex@example.com' })
    assert.equal(result.ok, false)
    assert.equal(result.code, 'REQUEST_FAILED')
  }

  assert.equal(stub.mock.callCount(), 0)
})

await test('unserializable writes fail before fetch', async (context) => {
  const stub = context.mock.method(globalThis, 'fetch', () => Promise.resolve(Response.json({})))
  const result = await api.patch('/api/preferences', { value: 1n })
  assert.equal(result.ok, false)
  assert.equal(result.code, 'INVALID_INPUT')
  assert.equal(stub.mock.callCount(), 0)
})

await test('offline failures discard exception details', async (context) => {
  context.mock.method(globalThis, 'fetch', () => Promise.reject(new TypeError('private details')))
  const result = await api.get('/api/health')
  assert.deepEqual(result, { ok: false, status: 0, code: 'NETWORK_ERROR' })
})

await test('HTTP errors preserve status and reject untrusted codes and messages', async (context) => {
  const stub = context.mock.method(globalThis, 'fetch', () =>
    Promise.resolve(
      Response.json({ error: { code: 'INVALID_ORIGIN', message: '<script>' } }, { status: 403 }),
    ),
  )
  const result = await api.post('/api/auth/login')
  assert.deepEqual(result, { ok: false, status: 403, code: 'INVALID_ORIGIN' })

  for (const code of ['<script>', 'constructor', '__proto__', 'signIn']) {
    stub.mock.mockImplementation(() =>
      Promise.resolve(Response.json({ error: { code } }, { status: 401 })),
    )
    const unknown = await api.get('/api/auth/me')
    assert.deepEqual(unknown, { ok: false, status: 401, code: 'REQUEST_FAILED' })
  }
})

await test('auth failures return only the status and validated code', async (context) => {
  const stub = context.mock.method(globalThis, 'fetch')

  for (const [path, status, code] of [
    ['/api/auth/login', 401, 'INVALID_CREDENTIALS'],
    ['/api/auth/login', 429, 'RATE_LIMITED'],
    ['/api/auth/register', 409, 'EMAIL_IN_USE'],
    ['/api/auth/register', 429, 'RATE_LIMITED'],
    ['/api/auth/register', 503, 'SERVICE_UNAVAILABLE'],
  ] as const) {
    stub.mock.mockImplementation(() =>
      Promise.resolve(Response.json({ error: { code, message: 'private' } }, { status })),
    )
    assert.deepEqual(await api.post(path), { ok: false, status, code })
  }
})

await test('malformed responses cannot become display text or successful data', async (context) => {
  const stub = context.mock.method(globalThis, 'fetch')

  for (const response of [
    new Response('<script>private</script>', { status: 502 }),
    new Response('{', { headers: { 'Content-Type': 'application/json' } }),
    Response.json('private'),
    Response.json(null),
    Response.json({ error: {} }, { status: 400 }),
  ]) {
    stub.mock.mockImplementation(() => Promise.resolve(response))
    const result = await api.get('/api/health')
    assert.deepEqual(result, { ok: false, status: response.status, code: 'INVALID_RESPONSE' })
  }
})
