import type { HealthResponse } from '@trading-demo/contracts'
import type { Pool } from 'pg'
import { createServer, type ServerResponse } from 'node:http'

import { apiRoutes } from './config/api-routes.config.js'
import { createKrakenExchange } from './infrastructure/exchanges/exchange.adapter.js'
import { createPreferencesRepository } from './modules/preferences/repositories/preferences.repository.js'
import { createRouter } from './core/http/http.router.js'
import { createSessionService } from './modules/auth/services/session.service.js'
import { createSessionsRepository } from './modules/auth/repositories/sessions.repository.js'
import { createUsersRepository } from './modules/auth/repositories/users.repository.js'
import { Environment } from './config/models/environment.model.js'
import { loadConfig } from './config/environment.config.js'
import { logFormats } from './shared/constants/request-log.constants.js'
import { observeRequest } from './middleware/request-logger.middleware.js'
import { readWriteBody } from './middleware/body.middleware.js'
import { registerAuthRoutes } from './modules/auth/auth.routes.js'
import { registerMarketRoutes } from './modules/market/market.routes.js'
import { registerPageRoutes } from './modules/pages/pages.routes.js'
import { registerPreferencesRoutes } from './modules/preferences/preferences.routes.js'
import type { RequestLogFormat } from './shared/models/request-log.model.js'
import { sendJson } from './core/http/http.response.js'
import type { SessionService } from './modules/auth/models/auth.model.js'
import { RateLimitError, RequestError, requestErrorCodes } from './core/http/http.errors.js'

function sendRequestError(response: ServerResponse, error: unknown) {
  if (response.headersSent) {
    response.destroy()

    return
  }

  const failure =
    error instanceof RequestError ? error : new RequestError(requestErrorCodes.INTERNAL_ERROR)

  if (failure instanceof RateLimitError) {
    response.setHeader('Retry-After', failure.retryAfterSeconds)
  }

  if (!response.req.complete) {
    response.setHeader('Connection', 'close')
  }

  sendJson(response, failure.status, { error: { code: failure.code } })
}

export function createAppServer(
  appOrigin = loadConfig({}).appOrigin,
  router = createRouter(),
  sessions?: SessionService,
  logFormat: RequestLogFormat = logFormats.text,
) {
  const missingPage = registerPageRoutes(router, sessions)
  router.get(apiRoutes.health, (_request, response) => {
    const health: HealthResponse = { status: 'ok' }
    sendJson(response, 200, health)
  })

  return createServer((request, response) => {
    const url = request.url ?? ''
    const route = router.match(request.method ?? '', url)
    observeRequest(response, route.path, logFormat)

    const missingDocument =
      'status' in route &&
      route.status === 404 &&
      request.method === 'GET' &&
      !/^\/api(?:[/?]|$)/.test(url)

    if ('handler' in route || missingDocument) {
      const handler = 'handler' in route ? route.handler : missingPage
      const body =
        request.method === 'GET' ? Promise.resolve(undefined) : readWriteBody(request, appOrigin)
      body
        .then((value) => handler(request, response, value))
        .catch((error: unknown) => {
          sendRequestError(response, error)
        })

      return
    }

    if (route.status === 405) {
      response.setHeader('Allow', route.allow)
    }

    sendJson(response, route.status, { error: { code: route.code } })
  })
}

export function createApp(appOrigin: string, pool: Pool | undefined, env: NodeJS.ProcessEnv) {
  const router = createRouter()
  const behindRender = Boolean(env.RENDER_EXTERNAL_URL)
  const isProduction = behindRender || env.NODE_ENV === Environment.PROD
  const logFormat = isProduction ? logFormats.json : logFormats.text
  const sessions = pool && createSessionService(createSessionsRepository(pool))
  registerAuthRoutes(router, {
    users: pool && createUsersRepository(pool),
    sessions,
    behindRender,
    secureCookie: isProduction || appOrigin.startsWith('https:'),
  })

  registerPreferencesRoutes(router, {
    sessions,
    preferences: pool && createPreferencesRepository(pool),
  })

  registerMarketRoutes(router, { sessions, exchange: createKrakenExchange() })

  return createAppServer(appOrigin, router, sessions, logFormat)
}
