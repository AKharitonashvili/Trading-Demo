import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'

import { api } from '../../src/api.js'
import { languageLoaders } from '../../src/config/languages.config.js'
import { openSettings } from '../../src/settings.js'
import type { SettingsEvents } from '../../src/shared/models/settings.model.js'

const preferences = { language: 'ka', theme: 'dark' }

function settingsEvents() {
  return {
    onExpired: assert.fail,
    onLoadFailed: assert.fail,
    onSaveFailed: () => assert.fail('Unexpected save failure'),
    onSaved: assert.fail,
  } satisfies SettingsEvents
}

async function accountWriter(context: TestContext, events: SettingsEvents) {
  context.mock.method(api, 'get', () =>
    Promise.resolve({ ok: true as const, status: 200, data: preferences }),
  )

  const settings = await openSettings('required', events)
  assert.ok(settings)

  return settings.save
}

await test('an expired required session redirects without loading a dictionary', async (context) => {
  const loaders = [
    context.mock.method(languageLoaders, 'en'),
    context.mock.method(languageLoaders, 'ka'),
    context.mock.method(languageLoaders, 'ru'),
  ]
  context.mock.method(globalThis, 'fetch', () =>
    Promise.resolve(Response.json({ error: { code: 'UNAUTHORIZED' } }, { status: 401 })),
  )

  const expired = context.mock.fn()
  assert.equal(
    await openSettings('required', { ...settingsEvents(), onExpired: expired }),
    undefined,
  )
  assert.equal(expired.mock.callCount(), 1)

  for (const loader of loaders) {
    assert.equal(loader.mock.callCount(), 0)
  }
})

await test('account reads distinguish valid settings, expired sessions and invalid data', async (context) => {
  const get = context.mock.method(api, 'get', () =>
    Promise.resolve({ ok: true as const, status: 200, data: preferences }),
  )
  assert.deepEqual((await openSettings('required', settingsEvents()))?.initial, preferences)
  assert.deepEqual(get.mock.calls[0]?.arguments, ['/api/preferences'])

  for (const data of [
    null,
    {},
    { ...preferences, theme: 'auto' },
    { ...preferences, language: 'constructor' },
  ]) {
    get.mock.mockImplementation(() => Promise.resolve({ ok: true as const, status: 200, data }))
    const failed = context.mock.fn()
    const settings = await openSettings('optional', { ...settingsEvents(), onLoadFailed: failed })
    assert.equal(failed.mock.callCount(), 1)
    assert.ok(settings)
    assert.deepEqual(settings.initial, { theme: 'system', language: 'en' })
    await settings.save({ theme: 'light' })
    assert.equal(failed.mock.callCount(), 2)
  }

  get.mock.mockImplementation(() =>
    Promise.resolve({
      ok: false as const,
      status: 401,
      code: 'UNAUTHORIZED' as const,
    }),
  )
  const guest = await openSettings('optional', settingsEvents())
  assert.deepEqual(guest?.initial, { theme: 'system', language: 'en' })
})

await test('a save sends only changed fields and queues newer choices in order', async (context) => {
  const patch = context.mock.method(api, 'patch', () =>
    Promise.resolve({ ok: true as const, status: 200, data: preferences }),
  )
  const saved = context.mock.fn()
  const write = await accountWriter(context, { ...settingsEvents(), onSaved: saved })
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
  const failed = context.mock.fn<SettingsEvents['onSaveFailed']>()
  const saved = context.mock.fn()
  const expired = context.mock.fn()
  const write = await accountWriter(context, {
    ...settingsEvents(),
    onSaveFailed: failed,
    onSaved: saved,
    onExpired: expired,
  })
  await write({ theme: 'dark' })
  assert.equal(failed.mock.callCount(), 1)
  assert.equal(saved.mock.callCount(), 0)
  patch.mock.mockImplementation(() =>
    Promise.resolve({ ok: true as const, status: 200, data: preferences }),
  )
  const retry = failed.mock.calls[0]?.arguments[0]
  assert.ok(retry)
  await retry()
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
  await write({ theme: 'light' })
  await retry()
  assert.equal(patch.mock.callCount(), 3)
  assert.equal(expired.mock.callCount(), 1)
  assert.equal(saved.mock.callCount(), 1)
})

await test('a failed in-flight save keeps the newest choice for retry', async (context) => {
  const patch = context.mock.method(api, 'patch', () => Promise.reject(new Error('offline')))
  const failed = context.mock.fn<SettingsEvents['onSaveFailed']>()
  const saved = context.mock.fn()
  const write = await accountWriter(context, {
    ...settingsEvents(),
    onSaveFailed: failed,
    onSaved: saved,
  })
  const first = write({ theme: 'light' })
  await write({ theme: 'dark' })
  await first
  assert.equal(failed.mock.callCount(), 1)
  patch.mock.mockImplementation(() =>
    Promise.resolve({ ok: true as const, status: 200, data: preferences }),
  )
  const retry = failed.mock.calls[0]?.arguments[0]
  assert.ok(retry)
  await retry()
  assert.deepEqual(patch.mock.calls[1]?.arguments, ['/api/preferences', { theme: 'dark' }])
  assert.equal(saved.mock.callCount(), 1)
})
