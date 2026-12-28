import assert from 'node:assert/strict'
import { test } from 'node:test'

import { createAuthRateLimiter } from '../../src/middleware/rate-limit.middleware.js'
import { RateLimitError } from '../../src/core/http/http.errors.js'

await test('attempts expire independently and blocked retries never extend a window', () => {
  let time = 0
  const checkAttempt = createAuthRateLimiter(() => time)
  function expectBlocked(client: string, retryAfterSeconds: number) {
    assert.throws(
      () => {
        checkAttempt(client)
      },
      (error: unknown) =>
        error instanceof RateLimitError && error.retryAfterSeconds === retryAfterSeconds,
    )
  }

  for (let attempt = 0; attempt < 5; attempt += 1) {
    checkAttempt('first')
  }

  expectBlocked('first', 60)

  time = 10_500

  for (let attempt = 0; attempt < 5; attempt += 1) {
    checkAttempt('second')
  }

  expectBlocked('first', 50)
  time = 59_999
  expectBlocked('first', 1)
  time = 60_000
  checkAttempt('first')
  expectBlocked('second', 11)
  time = 70_501
  checkAttempt('second')
})
