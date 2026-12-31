import assert from 'node:assert/strict'
import { once } from 'node:events'
import type { Server } from 'node:http'
import { stripVTControlCharacters } from 'node:util'
import { test, type TestContext } from 'node:test'

import { createRouter } from '../../src/core/http/http.router.js'
import { Environment } from '../../src/config/models/environment.model.js'
import { logFormats } from '../../src/shared/constants/request-log.constants.js'
import { createApp, createAppServer } from '../../src/app.js'

async function listen(context: TestContext, server: Server) {
  context.after(() => {
    server.close()
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  assert.ok(address && typeof address === 'object')

  return `http://127.0.0.1:${String(address.port)}`
}

for (const [env, format] of [
  [{ NODE_ENV: Environment.DEV }, 'text'],
  [{ NODE_ENV: Environment.TEST }, 'text'],
  [{ NODE_ENV: Environment.PROD }, 'json'],
  [{ RENDER_EXTERNAL_URL: 'https://demo.example' }, 'json'],
] as const) {
  const mode = 'NODE_ENV' in env ? env.NODE_ENV : 'Render'

  await test(`${mode} uses ${format} request logs`, async (context) => {
    const lines: string[] = []
    context.mock.method(console, 'info', (line: string) => {
      lines.push(stripVTControlCharacters(line))
    })
    const server = createApp('http://localhost', undefined, env)
    const base = await listen(context, server)
    const response = await fetch(base + '/api/health')
    await response.text()
    assert.equal(lines.length, 1)
    const [line] = lines
    assert.ok(line)

    if (format === 'json') {
      assert.partialDeepStrictEqual(JSON.parse(line), { level: 'INFO', path: '/api/health' })
    } else {
      assert.match(line, /INFO +GET +\/api\/health +200 /)
    }
  })
}

await test('JSON logs identify each response once and exclude private request data', async (context) => {
  const lines: { method: string; line: string }[] = []

  for (const method of ['info', 'warn', 'error', 'log'] as const) {
    context.mock.method(console, method, (line: string) => {
      lines.push({ method, line })
    })
  }

  const origin = 'https://demo.example'
  const router = createRouter()
  router.post('/fail', () => {
    throw new Error('private-exception')
  })
  router.post('/interrupt', (_request, response) => {
    response.destroy()
  })
  const server = createAppServer(origin, router, undefined, logFormats.json)
  const base = await listen(context, server)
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
    const output = lines.shift()
    assert.ok(output)
    assert.equal(output.method, level.toLowerCase())
    assert.doesNotMatch(output.line, /private/)
    const entry: unknown = JSON.parse(output.line)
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
  assert.equal(interrupted.method, 'warn')
  assert.doesNotMatch(interrupted.line, /private/)
  assert.partialDeepStrictEqual(JSON.parse(interrupted.line), {
    level: 'WARN',
    outcome: 'interrupted',
    status: null,
    path: '/interrupt',
    method: 'POST',
  })
})

await test('local logs show concise request details and mark interruptions', async (context) => {
  const lines: string[] = []

  for (const method of ['info', 'warn', 'error'] as const) {
    context.mock.method(console, method, (line: string) => {
      lines.push(stripVTControlCharacters(line))
    })
  }

  const router = createRouter()
  router.get('/fail', () => {
    throw new Error('private-exception')
  })
  router.get('/interrupt', (_request, response) => {
    response.destroy()
  })
  const server = createAppServer('http://localhost', router)
  const base = await listen(context, server)

  for (const path of ['/api/health?token=private-query', '/api/private-path', '/fail']) {
    const response = await fetch(base + path)
    await response.text()
  }

  await assert.rejects(fetch(base + '/interrupt'))
  assert.equal(lines.length, 4)
  assert.match(lines[0] ?? '', /^\d\d:\d\d:\d\d +INFO +GET +\/api\/health +200 +\d+ms$/)
  assert.match(lines[1] ?? '', /^\d\d:\d\d:\d\d +WARN +GET +unmatched +404 +\d+ms$/)
  assert.match(lines[2] ?? '', /^\d\d:\d\d:\d\d +ERROR +GET +\/fail +500 +\d+ms$/)
  assert.match(lines[3] ?? '', /^\d\d:\d\d:\d\d +WARN +GET +\/interrupt +--- +\d+ms +interrupted$/)
})
