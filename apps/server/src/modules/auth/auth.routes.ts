import type { IncomingMessage } from 'node:http'
import { isIP } from 'node:net'

import { apiRoutes } from '../../config/api-routes.config.js'
import type { AuthOptions } from './models/auth.model.js'
import { createAuthRateLimiter } from '../../middleware/rate-limit.middleware.js'
import { loginAccount } from './controllers/login.controller.js'
import { logout } from './controllers/logout.controller.js'
import { registerAccount } from './controllers/register.controller.js'
import type { Router } from '../../shared/models/router.model.js'
import { sendJson } from '../../core/http/http.response.js'
import {
  expiredSessionCookie,
  requireSession,
  sessionCookie,
} from '../../middleware/session.middleware.js'
import { RequestError, requestErrorCodes } from '../../core/http/http.errors.js'

export function registerAuthRoutes(router: Router, options: AuthOptions) {
  const { users, sessions, behindRender, secureCookie } = options
  const checkAttempt = createAuthRateLimiter()

  function limitAttempt(request: IncomingMessage) {
    const forwarded = behindRender ? request.headers['x-forwarded-for'] : undefined
    const address = typeof forwarded === 'string' ? forwarded.split(',').at(-1)?.trim() : undefined
    checkAttempt(address && isIP(address) ? address : (request.socket.remoteAddress ?? 'unknown'))
  }

  router.post(apiRoutes.auth.register, async (request, response, body) => {
    limitAttempt(request)
    await registerAccount(users, body)
    response.writeHead(201, { 'Cache-Control': 'no-store' }).end()
  })

  router.post(apiRoutes.auth.login, async (request, response, body) => {
    limitAttempt(request)
    const { user, token } = await loginAccount(options, body)
    response.setHeader('Set-Cookie', sessionCookie(token, secureCookie))
    sendJson(response, 200, user)
  })

  router.post(apiRoutes.auth.logout, async (request, response) => {
    const session = await requireSession(request, sessions)
    await logout(sessions, session)
    response
      .writeHead(204, {
        'Set-Cookie': expiredSessionCookie(secureCookie),
        'Cache-Control': 'no-store',
      })
      .end()
  })

  router.get(apiRoutes.auth.me, async (request, response) => {
    const session = await requireSession(request, sessions)

    if (!users) {
      throw new RequestError(requestErrorCodes.SERVICE_UNAVAILABLE)
    }

    const user = await users.findById(session.userId)

    if (!user) {
      throw new RequestError(requestErrorCodes.UNAUTHORIZED)
    }

    sendJson(response, 200, user)
  })
}
