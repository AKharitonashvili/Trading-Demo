import { type IncomingMessage, request } from 'node:http'

import assert from 'node:assert/strict'
import { once } from 'node:events'
import { test } from 'node:test'

import { createAppServer } from '../../src/app.js'
import { createRouter } from '../../src/core/http/http.router.js'
import type { Handler } from '../../src/shared/models/router.model.js'

import { createAuthRateLimiter } from '../../src/middleware/rate-limit.middleware.js'
import { maxBodyBytes } from '../../src/middleware/body.middleware.js'

await test('write routes validate requests before invoking handlers', async (context) => {
  const origin = 'https://demo.example'
  const headers = { origin, 'content-type': 'application/json' }
  const router = createRouter()
  const received: unknown[] = []
  const accept: Handler = (_request, response, body) => {
    received.push(body)
    response.writeHead(204).end()
  }
  router.post('/write', accept)
  router.patch('/write', accept)
  const checkAttempt = createAuthRateLimiter(() => 0)
  const authenticate: Handler = (request, response) => {
    checkAttempt(request.socket.remoteAddress ?? 'unknown')
    response.writeHead(204).end()
  }
  router.post('/api/auth/login', authenticate)
  router.post('/api/auth/register', authenticate)
  router.post('/failure', () => {
    throw new Error('private detail')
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
  const url = base + '/write'

  async function reject(response: Response, status: number, code: string) {
    assert.equal(response.status, status)
    assert.equal(response.headers.get('cache-control'), 'no-store')
    assert.deepEqual(await response.json(), { error: { code } })
  }

  await context.test('missing and foreign origins fail before parsing', async () => {
    for (const value of [undefined, 'null', 'https://other.example']) {
      const response = await fetch(url, {
        method: 'POST',
        headers: value ? { origin: value } : {},
        body: '{',
      })
      await reject(response, 403, 'INVALID_ORIGIN')
    }
  })

  await context.test(
    'invalid JSON, UTF-8 and unsupported representations are rejected',
    async () => {
      for (const body of ['', '{', new Uint8Array([34, 255, 34])]) {
        await reject(await fetch(url, { method: 'PATCH', headers, body }), 400, 'INVALID_JSON')
      }

      for (const type of ['text/plain', 'application/jsonp', 'application/json; charset=ascii']) {
        await reject(
          await fetch(url, {
            method: 'POST',
            headers: { origin, 'content-type': type },
            body: '{}',
          }),
          415,
          'UNSUPPORTED_MEDIA_TYPE',
        )
      }

      await reject(
        await fetch(url, { method: 'POST', headers: { origin } }),
        415,
        'UNSUPPORTED_MEDIA_TYPE',
      )
      await reject(
        await fetch(url, {
          method: 'POST',
          headers: { ...headers, 'content-encoding': 'gzip' },
          body: '{}',
        }),
        415,
        'UNSUPPORTED_MEDIA_TYPE',
      )
    },
  )

  const exact = JSON.stringify('é'.repeat((maxBodyBytes - 2) / 2))
  await context.test('enforce the byte limit with and without Content-Length', async () => {
    await reject(
      await fetch(url, { method: 'POST', headers, body: exact + ' ' }),
      413,
      'PAYLOAD_TOO_LARGE',
    )
    const outgoing = request(url, { method: 'POST', headers })
    const reply = once(outgoing, 'response')
    outgoing.write(exact)
    outgoing.end(' ')
    const [response] = (await reply) as [IncomingMessage]
    assert.equal(response.statusCode, 413)
    response.setEncoding('utf8')
    let body = ''

    for await (const chunk of response) {
      body += String(chunk)
    }

    assert.deepEqual(JSON.parse(body), { error: { code: 'PAYLOAD_TOO_LARGE' } })
    assert.deepEqual(received, [])
  })

  await context.test(
    'both write methods receive parsed JSON including the exact byte limit',
    async () => {
      const post = await fetch(url, { method: 'POST', headers, body: exact })
      assert.equal(post.status, 204)
      const patch = await fetch(url, {
        method: 'PATCH',
        headers: { origin, 'content-type': 'Application/JSON; charset=UTF-8' },
        body: '{"theme":"dark"}',
      })
      assert.equal(patch.status, 204)
      assert.deepEqual(received, [JSON.parse(exact), { theme: 'dark' }])
    },
  )

  await context.test('login and registration share a limit and return retry timing', async () => {
    const post = (path: string) => fetch(base + path, { method: 'POST', headers, body: '{}' })

    for (let attempt = 0; attempt < 5; attempt += 1) {
      assert.equal((await post('/api/auth/login')).status, 204)
    }

    for (const path of ['/api/auth/register', '/api/auth/login']) {
      const response = await post(path)
      await reject(response, 429, 'RATE_LIMITED')
      assert.equal(response.headers.get('retry-after'), '60')
    }

    assert.equal((await post('/write')).status, 204)
  })

  await context.test('unexpected failures keep implementation details private', async () => {
    await reject(
      await fetch(base + '/failure', { method: 'POST', headers, body: '{}' }),
      500,
      'INTERNAL_ERROR',
    )
  })
})
