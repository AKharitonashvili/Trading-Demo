import { isIP } from 'node:net'

import { createAuthRateLimiter } from '../../middleware/rate-limit.js'
import { registerAccount } from './register.controller.js'
import type { Router } from '../../shared/models/router.model.js'
import type { UsersRepository } from './models/repositories.model.js'

export function registerAuthRoutes(
  router: Router,
  users: UsersRepository | undefined,
  behindRender = false,
) {
  const checkAttempt = createAuthRateLimiter()
  router.post('/api/auth/register', async (request, response, body) => {
    const forwarded = behindRender ? request.headers['x-forwarded-for'] : undefined
    const address = typeof forwarded === 'string' ? forwarded.split(',').at(-1)?.trim() : undefined
    checkAttempt(address && isIP(address) ? address : (request.socket.remoteAddress ?? 'unknown'))
    await registerAccount(users, body)
    response.writeHead(201, { 'Cache-Control': 'no-store' }).end()
  })
}
