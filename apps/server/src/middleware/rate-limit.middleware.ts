import { RateLimitError } from '../core/http/http.errors.js'
import type { RateLimitWindow } from './models/rate-limit.model.js'

const maxAttempts = 5
const windowMs = 60_000
const msPerSecond = 1000

export function createAuthRateLimiter(now = () => performance.now()) {
  const windows = new Map<string, RateLimitWindow>()

  return function checkAttempt(client: string) {
    const time = now()

    for (const [key, window] of windows) {
      if (window.expiresAt > time) {
        break
      }

      windows.delete(key)
    }

    const current = windows.get(client)

    if (!current) {
      windows.set(client, { attempts: 1, expiresAt: time + windowMs })

      return
    }

    if (current.attempts >= maxAttempts) {
      throw new RateLimitError(Math.ceil((current.expiresAt - time) / msPerSecond))
    }

    current.attempts += 1
  }
}
