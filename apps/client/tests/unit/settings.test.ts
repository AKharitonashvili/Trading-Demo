import assert from 'node:assert/strict'
import { test } from 'node:test'

import { api } from '../../src/api.js'
import { languageLoaders } from '../../src/config/languages.config.js'
import { createPreferenceWriter, loadPreferences } from '../../src/settings.js'

await test('a guest preferences 401 does not load a dictionary', async (context) => {
  const loaders = [
    context.mock.method(languageLoaders, 'en'),
    context.mock.method(languageLoaders, 'ka'),
    context.mock.method(languageLoaders, 'ru'),
  ]
  context.mock.method(globalThis, 'fetch', () =>
    Promise.resolve(Response.json({ error: { code: 'UNAUTHORIZED' } }, { status: 401 })),
  )

  assert.equal(await loadPreferences(), null)

  for (const loader of loaders) {
    assert.equal(loader.mock.callCount(), 0)
  }
})

const preferences = { language: 'ka', theme: 'dark' }

await test('account reads distinguish valid settings, expired sessions and invalid data', async (context) => {
  const get = context.mock.method(api, 'get', () =>
    Promise.resolve({ ok: true as const, status: 200, data: preferences }),
  )
  assert.deepEqual(await loadPreferences(), preferences)
  assert.deepEqual(get.mock.calls[0]?.arguments, ['/api/preferences'])

  for (const data of [
    null,
    {},
    { ...preferences, theme: 'auto' },
    { ...preferences, language: 'constructor' },
  ]) {
    get.mock.mockImplementation(() => Promise.resolve({ ok: true as const, status: 200, data }))
    assert.equal(await loadPreferences(), undefined)
  }

  get.mock.mockImplementation(() =>
    Promise.resolve({
      ok: false as const,
      status: 401,
      code: 'UNAUTHORIZED' as const,
    }),
  )
  assert.equal(await loadPreferences(), null)
})

await test('a save sends only changed fields and queues newer choices in order', async (context) => {
  const patch = context.mock.method(api, 'patch', () =>
    Promise.resolve({ ok: true as const, status: 200, data: preferences }),
  )
  const saved = context.mock.fn()
  const write = createPreferenceWriter(assert.fail, saved, assert.fail)
  const first = write({ theme: 'dark' })
  const second = write({ language: 'ru' })
  const third = write({ language: 'ka' })
  assert.equal(patch.mock.callCount(), 1)
  await Promise.all([first, second, third])
  assert.deepEqual(
    patch.mock.calls.map((call) => call.arguments),
    [
      ['/api/preferences', { theme: 'dark' }],
      ['/api/preferences', { language: 'ka' }],
    ],
  )
  assert.equal(saved.mock.callCount(), 1)
})

await test('failed changes survive retry and expired sessions stop saving', async (context) => {
  const patch = context.mock.method(api, 'patch', () =>
    Promise.resolve({
      ok: false as const,
      status: 503,
      code: 'SERVICE_UNAVAILABLE' as const,
    }),
  )
  const failed = context.mock.fn()
  const saved = context.mock.fn()
  const expired = context.mock.fn()
  const write = createPreferenceWriter(failed, saved, expired)
  await write({ theme: 'dark' })
  assert.equal(failed.mock.callCount(), 1)
  assert.equal(saved.mock.callCount(), 0)
  patch.mock.mockImplementation(() =>
    Promise.resolve({ ok: true as const, status: 200, data: preferences }),
  )
  await write({})
  assert.deepEqual(patch.mock.calls[1]?.arguments, ['/api/preferences', { theme: 'dark' }])
  assert.equal(saved.mock.callCount(), 1)
  patch.mock.mockImplementation(() =>
    Promise.resolve({
      ok: false as const,
      status: 401,
      code: 'UNAUTHORIZED' as const,
    }),
  )
  await write({ language: 'ru' })
  assert.equal(expired.mock.callCount(), 1)
  assert.equal(saved.mock.callCount(), 1)
})

await test('a failed in-flight save keeps the newest choice for retry', async (context) => {
  const patch = context.mock.method(api, 'patch', () => Promise.reject(new Error('offline')))
  const failed = context.mock.fn()
  const saved = context.mock.fn()
  const write = createPreferenceWriter(failed, saved, assert.fail)
  const first = write({ theme: 'light' })
  await write({ theme: 'dark' })
  await first
  assert.equal(failed.mock.callCount(), 1)
  patch.mock.mockImplementation(() =>
    Promise.resolve({ ok: true as const, status: 200, data: preferences }),
  )
  await write({})
  assert.deepEqual(patch.mock.calls[1]?.arguments, ['/api/preferences', { theme: 'dark' }])
  assert.equal(saved.mock.callCount(), 1)
})
