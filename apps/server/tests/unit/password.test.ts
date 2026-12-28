import assert from 'node:assert/strict'
import { test } from 'node:test'

import { hashPassword, verifyPassword } from '../../src/modules/auth/services/password.service.js'

import { validateCredentials } from '../../src/modules/auth/validators/account.validator.js'

const email = 'demo@example.com'
const password = 'TestAccount42'

await test('normalize email and preserve the password exactly', () => {
  assert.deepEqual(validateCredentials({ email: "  O'Brien+Demo@Sub.Example.COM\t", password }), {
    email: "o'brien+demo@sub.example.com",
    password,
  })
})

await test('reject malformed credentials and invalid email addresses', () => {
  for (const input of [
    null,
    [],
    true,
    {},
    { email },
    { email, password: 42 },
    { email: [], password },
  ]) {
    assert.equal(validateCredentials(input), null)
  }

  for (const invalid of [
    '',
    'demo',
    '@example.com',
    'demo@',
    'demo@@example.com',
    'a b@example.com',
    '.demo@example.com',
    'demo.@example.com',
    'd..emo@example.com',
    'demo@localhost',
    'demo@-example.com',
    'demo@example-.com',
    'demo@example..com',
    'a'.repeat(65) + '@example.com',
    'demo@' + 'a'.repeat(64) + '.com',
    'demo@' + 'example.'.repeat(31) + 'com',
  ]) {
    assert.equal(validateCredentials({ email: invalid, password }), null)
  }
})

await test('password boundaries count Unicode code points and reject invalid text', async () => {
  for (const value of ['🔑'.repeat(9), 'a'.repeat(15)]) {
    assert.deepEqual(validateCredentials({ email, password: value }), { email, password: value })
  }

  for (const value of [
    '',
    '🔑'.repeat(8),
    'a'.repeat(16),
    ' '.repeat(10),
    ' ' + password,
    password + ' ',
    'Test Account',
    'Test\tAccount',
    'Test\nAccount',
    'Test\u00a0Account',
    password + '\ud800',
  ]) {
    assert.equal(validateCredentials({ email, password: value }), null)
    await assert.rejects(hashPassword(value), RangeError)
  }
})

await test('equal passwords get distinct salts and only the original password verifies', async () => {
  const first = await hashPassword(password)
  const second = await hashPassword(password)
  assert.match(first, /^scrypt\$32768\$8\$3\$[a-f0-9]{32}\$[a-f0-9]{64}$/)
  assert.notEqual(first.split('$')[4], second.split('$')[4])
  assert.notEqual(first.split('$')[5], second.split('$')[5])
  assert.equal(await verifyPassword(password, first), true)
  assert.equal(await verifyPassword(password, second), true)
  assert.equal(await verifyPassword(password.toLowerCase(), first), false)
})

await test('verification rejects an out-of-policy password even when its hash matches', async () => {
  const record =
    'scrypt$32768$8$3$23dd8c274f4df72f6badfc003ca5d5d7$54445c52e29cb99e9a53adb9e62ab0830f7cb912a1a0dae12e0e4d656cd420cd'
  assert.equal(await verifyPassword('legacy test passphrase', record), false)
})

await test('reject malformed records and unsupported parameters', async () => {
  const record = await hashPassword(password)

  for (const invalid of [
    '',
    record.slice(0, -1),
    record + '$extra',
    record.slice(0, -1) + 'z',
    record.replace('32768', '65536'),
  ]) {
    assert.equal(await verifyPassword(password, invalid), false)
  }
})
