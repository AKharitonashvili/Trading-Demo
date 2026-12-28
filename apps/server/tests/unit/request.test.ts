import assert from 'node:assert/strict'
import { test } from 'node:test'

import { loadConfig } from '../../src/config/environment.config.js'
import { requireOrigin } from '../../src/middleware/origin.middleware.js'

await test('HOST overrides the listener independently of the port and public origin', () => {
  const local = loadConfig({ HOST: 'localhost', PORT: '8080' })
  assert.equal(local.host, 'localhost')
  assert.equal(local.appOrigin, 'http://localhost:8080')
  assert.equal(loadConfig({ HOST: '::1' }).appOrigin, 'http://[::1]:3000')
  assert.equal(loadConfig({ HOST: '::' }).appOrigin, 'http://[::1]:3000')
  assert.equal(loadConfig({ HOST: '0.0.0.0' }).appOrigin, 'http://127.0.0.1:3000')
  const render = loadConfig({ HOST: '127.0.0.1', RENDER_EXTERNAL_URL: 'https://demo.onrender.com' })
  assert.equal(render.host, '127.0.0.1')
  assert.equal(render.appOrigin, 'https://demo.onrender.com')

  for (const host of ['', ' ', 'localhost:3000', 'http://localhost', '127.0.0.999']) {
    assert.throws(() => loadConfig({ HOST: host }), /Invalid HOST/)
  }
})

await test('the allowed origin follows the port or an explicit HTTP origin', () => {
  assert.equal(loadConfig({ PORT: '8080' }).appOrigin, 'http://127.0.0.1:8080')
  assert.equal(
    loadConfig({ APP_ORIGIN: 'https://Demo.example:443/' }).appOrigin,
    'https://demo.example',
  )

  for (const value of [
    '',
    'null',
    'file:///tmp',
    'https://user@example.com',
    'https://example.com/page',
    'https://example.com?q=1',
  ]) {
    assert.throws(() => loadConfig({ APP_ORIGIN: value }), /Invalid APP_ORIGIN/)
  }
})

await test('Render uses its assigned port and public origin while local servers stay on loopback', () => {
  const render = { PORT: '10000', RENDER_EXTERNAL_URL: 'https://demo.onrender.com' }
  const config = loadConfig(render)
  assert.equal(config.host, '0.0.0.0')
  assert.equal(config.port, 10000)
  assert.equal(config.appOrigin, render.RENDER_EXTERNAL_URL)
  assert.equal(
    loadConfig({ ...render, APP_ORIGIN: 'https://demo.example' }).appOrigin,
    'https://demo.example',
  )
  assert.equal(loadConfig({ APP_ORIGIN: 'https://demo.example' }).host, '127.0.0.1')
  assert.throws(() => loadConfig({ RENDER_EXTERNAL_URL: 'invalid' }), /Invalid APP_ORIGIN/)
})

await test('origin checks require an exact scheme, hostname and port', () => {
  const allowed = 'https://demo.example'
  requireOrigin(allowed, allowed)

  for (const value of [
    undefined,
    '',
    'null',
    'http://demo.example',
    'https://demo.example:444',
    'https://demo.example.invalid',
    allowed + ', ' + allowed,
  ]) {
    assert.throws(
      () => {
        requireOrigin(value, allowed)
      },
      { status: 403, code: 'INVALID_ORIGIN' },
    )
  }
})
