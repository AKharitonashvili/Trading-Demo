import assert from 'node:assert/strict'
import { test } from 'node:test'

import { colorScheme, parseTheme } from '../../src/theme.js'

await test('missing or unsupported guest values follow the system', () => {
  for (const value of [null, '', 'auto', 'dark light', 'system']) {
    assert.equal(parseTheme(value), 'system')
  }
})

await test('explicit choices override CSS and System clears the override', () => {
  assert.equal(colorScheme(parseTheme('dark')), 'dark')
  assert.equal(colorScheme(parseTheme('light')), 'light')
  assert.equal(colorScheme('system'), '')
})
