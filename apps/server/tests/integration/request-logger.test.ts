import assert from 'node:assert/strict'
import { once } from 'node:events'
import { test } from 'node:test'

import { createAppServer } from '../../src/server.js'
import { createRouter } from '../../src/core/http/http.router.js'

await test('HTTP logs identify each response once and exclude private request data', async (context) => {
  const lines: string[] = []
  context.mock.method(console, 'log', (line: string) => {
    lines.push(line)
  })
  const origin = 'https://demo.example'
  const router = createRouter()
  router.post('/fail', () => {
    throw new Error('private-exception')
  })
  router.post('/interrupt', (_request, response) => {
    response.destroy()
  })
  const server = createAppServer(origin, router)
  context.after(() => {
    server.close()
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  assert.ok(address && typeof address === 'object')
  const base = `http://127.0.0.1:${String(address.port)}`
  const write = {
    method: 'POST',
    headers: {
      origin,
      'content-type': 'application/json',
      'x-request-id': 'private-id',
      cookie: 'session=private-cookie',
      authorization: 'Bearer private-token',
    },
    body: JSON.stringify({ password: 'private-body' }),
  }
  const ids = new Set<string>()
  for (const [url, options, status, level, path] of [
    ['/api/health?token=private-query', undefined, 200, 'INFO', '/api/health'],
    ['/login', undefined, 200, 'INFO', '/login'],
    ['/api/private-path', undefined, 404, 'WARN', 'unmatched'],
    ['/login', write, 405, 'WARN', '/login'],
    ['/fail', { ...write, body: '{' }, 400, 'WARN', '/fail'],
    ['/fail', write, 500, 'ERROR', '/fail'],
  ] as const) {
    const response = await fetch(base + url, options)
    await response.text()
    assert.equal(response.status, status)
    const requestId = response.headers.get('x-request-id')
    assert.ok(requestId)
    assert.equal(ids.has(requestId), false)
    ids.add(requestId)
    const line = lines.shift()
    assert.ok(line)
    assert.doesNotMatch(line, /private/)
    const entry: unknown = JSON.parse(line)
    assert.ok(entry && typeof entry === 'object' && 'timestamp' in entry && 'durationMs' in entry)
    assert.ok(typeof entry.timestamp === 'string' && Number.isFinite(Date.parse(entry.timestamp)))
    assert.ok(typeof entry.durationMs === 'number' && entry.durationMs >= 0)
    assert.deepEqual(entry, {
      timestamp: entry.timestamp,
      durationMs: entry.durationMs,
      method: options?.method ?? 'GET',
      path,
      level,
      status,
      requestId,
      outcome: 'completed',
    })
  }
  await assert.rejects(fetch(base + '/interrupt', write))
  assert.equal(lines.length, 1)
  const [interrupted] = lines
  assert.ok(interrupted)
  assert.doesNotMatch(interrupted, /private/)
  assert.partialDeepStrictEqual(JSON.parse(interrupted), {
    level: 'WARN',
    outcome: 'interrupted',
    status: null,
    path: '/interrupt',
    method: 'POST',
  })
})
