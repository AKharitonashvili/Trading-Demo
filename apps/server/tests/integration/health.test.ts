import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { once } from 'node:events'
import { spawnSync } from 'node:child_process'
import { test } from 'node:test'

import { createAppServer } from '../../src/server.js'
import { loadConfig } from '../../src/config/environment.config.js'

await test('health is public and returns only the server status', async (context) => {
  const server = createAppServer()
  context.after(() => {
    server.close()
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  assert.ok(address && typeof address === 'object')
  const url = `http://127.0.0.1:${String(address.port)}/api/health`

  for (const path of [url, url + '?check=1']) {
    const response = await fetch(path)
    assert.equal(response.status, 200)
    assert.equal(response.headers.get('content-type'), 'application/json; charset=utf-8')
    assert.equal(response.headers.get('cache-control'), 'no-store')
    assert.deepEqual(await response.json(), { status: 'ok' })
  }
  const unsupported = await fetch(url, { method: 'POST' })
  assert.equal(unsupported.status, 405)
  assert.equal(unsupported.headers.get('allow'), 'GET')
  assert.deepEqual(await unsupported.json(), { error: { code: 'METHOD_NOT_ALLOWED' } })
})

await test('PORT defaults only when missing and accepts decimal ports in range', () => {
  assert.equal(loadConfig({}).port, 3000)
  for (const port of [1, 8080, 65535]) {
    assert.equal(loadConfig({ PORT: String(port) }).port, port)
  }
  for (const value of ['', ' ', '-1', '0', '65536', '3.5', '3e3', '0xff', '3000abc']) {
    assert.throws(() => loadConfig({ PORT: value }), /Invalid PORT/)
  }
})

await test('invalid configuration stops the compiled server without printing the value', () => {
  const entry = fileURLToPath(new URL('../../src/server.js', import.meta.url))
  const result = spawnSync(process.execPath, [entry], {
    env: { PORT: 'private-test-value' },
    encoding: 'utf8',
    timeout: 5000,
  })
  assert.ifError(result.error)
  assert.equal(result.status, 1)
  assert.match(result.stderr, /Invalid PORT/)
  assert.doesNotMatch(result.stdout + result.stderr, /private-test-value/)
})
