import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'

import { languageLoaders } from '../../src/config/languages.config.js'
import { createTranslator, parseLanguage } from '../../src/language.js'

const { default: en } = await languageLoaders.en()

await test('every language covers all English messages and API errors', async () => {
  for (const load of Object.values(languageLoaders)) {
    const { default: dictionary } = await load()
    assert.deepEqual(Object.keys(dictionary).sort(), Object.keys(en).sort())
    assert.ok(Object.values(dictionary).every((text) => text.trim()))
  }
})

await test('page translations reference known messages', async () => {
  for (const page of ['login', 'register', 'market', '404']) {
    const html = await readFile(
      new URL('../../../src/pages/' + page + '.html', import.meta.url),
      'utf8',
    )

    for (const [, key] of html.matchAll(/data-i18n(?:-label|-placeholder)?="([^"]+)"/g)) {
      assert.ok(key && Object.hasOwn(en, key), key)
    }
  }
})

await test('unknown preferences fall back to English', () => {
  assert.equal(parseLanguage('ka'), 'ka')
  assert.equal(parseLanguage('ru'), 'ru')
  assert.equal(parseLanguage(null), 'en')
  assert.equal(parseLanguage('constructor'), 'en')
})

await test('the saved language loads without fetching English until a key is missing', async (context) => {
  const loaders = { ...languageLoaders }
  const english = context.mock.method(loaders, 'en')
  const russian = context.mock.method(loaders, 'ru')
  const { default: ka } = await languageLoaders.ka()
  loaders.ka = () => Promise.resolve({ default: { ...ka, signOut: '' } })
  const translator = createTranslator(loaders)
  const selected = await translator.select('ka')
  assert.equal(selected?.language, 'ka')
  assert.equal(await translator.message('signIn'), ka.signIn)
  assert.equal(english.mock.callCount(), 0)
  assert.equal(russian.mock.callCount(), 0)
  assert.equal(await translator.message('signOut'), 'Sign out')
  assert.equal(english.mock.callCount(), 1)
})

await test('a failed preferred language retries in English', async () => {
  const translator = createTranslator({
    ...languageLoaders,
    ka: () => Promise.reject(new Error('offline')),
  })
  assert.equal((await translator.select('ka'))?.language, 'en')
  assert.equal(await translator.message('signIn'), 'Sign in')
})

await test('a slow selection cannot replace a newer one', async () => {
  let release: (() => void) | undefined
  const slow = new Promise<void>((resolve) => {
    release = resolve
  })
  const translator = createTranslator({
    ...languageLoaders,
    ka: async () => {
      await slow

      return languageLoaders.ka()
    },
  })
  const first = translator.select('ka')
  assert.equal((await translator.select('ru'))?.language, 'ru')
  release?.()
  assert.equal(await first, undefined)
  assert.equal(await translator.message('signIn'), (await languageLoaders.ru()).default.signIn)
})
