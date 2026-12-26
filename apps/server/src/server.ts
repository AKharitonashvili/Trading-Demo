import type { HealthResponse } from '@trading-demo/shared'
import { createServer, type ServerResponse } from 'node:http'

import { connectDatabase } from './infrastructure/database/postgres/postgres.connection.js'
import { createRouter } from './core/http/http.router.js'
import { createSessionService } from './modules/auth/services/session.service.js'
import { createSessionsRepository } from './modules/auth/repositories/sessions.repository.js'
import { createUsersRepository } from './modules/auth/repositories/users.repository.js'
import { loadConfig } from './config/environment.config.js'
import { observeRequest } from './middleware/request-logger.middleware.js'
import { readWriteBody } from './middleware/body.middleware.js'
import { registerAuthRoutes } from './modules/auth/auth.routes.js'
import { sendJson } from './core/http/http.response.js'
import { RateLimitError, RequestError } from './core/http/http.errors.js'

import { missingPage, registerPageRoutes } from './modules/pages/pages.routes.js'

function sendRequestError(response: ServerResponse, error: unknown) {
  if (response.headersSent) {
    response.destroy()
    return
  }
  const failure = error instanceof RequestError ? error : new RequestError('INTERNAL_ERROR')
  if (failure instanceof RateLimitError) {
    response.setHeader('Retry-After', failure.retryAfterSeconds)
  }
  if (!response.req.complete) {
    response.setHeader('Connection', 'close')
  }
  sendJson(response, failure.status, { error: { code: failure.code } })
}

export function createAppServer(appOrigin = loadConfig({}).appOrigin, router = createRouter()) {
  registerPageRoutes(router)
  router.get('/api/health', (_request, response) => {
    const health: HealthResponse = { status: 'ok' }
    sendJson(response, 200, health)
  })

  return createServer((request, response) => {
    const url = request.url ?? ''
    const route = router.match(request.method ?? '', url)
    observeRequest(response, route.path)
    if ('handler' in route) {
      const body =
        request.method === 'GET' ? Promise.resolve(undefined) : readWriteBody(request, appOrigin)
      body
        .then((value) => route.handler(request, response, value))
        .catch((error: unknown) => {
          sendRequestError(response, error)
        })
      return
    }

    if (route.status === 404 && request.method === 'GET' && !/^\/api(?:[/?]|$)/.test(url)) {
      missingPage(request, response)
      return
    }
    if (route.status === 405) {
      response.setHeader('Allow', route.allow)
    }
    sendJson(response, route.status, { error: { code: route.code } })
  })
}

if (import.meta.main) {
  const { host, port, databaseUrl, appOrigin } = loadConfig(process.env)
  const pool = databaseUrl === undefined ? undefined : await connectDatabase(databaseUrl)
  const router = createRouter()
  const behindRender = Boolean(process.env.RENDER_EXTERNAL_URL)
  registerAuthRoutes(router, {
    users: pool && createUsersRepository(pool),
    sessions: pool && createSessionService(createSessionsRepository(pool)),
    behindRender,
    secureCookie:
      behindRender || process.env.NODE_ENV === 'production' || appOrigin.startsWith('https:'),
  })
  const server = createAppServer(appOrigin, router)
  server.once('close', () => {
    pool?.end().catch(() => {
      console.error('Unable to close the PostgreSQL pool.')
      process.exitCode = 1
    })
  })
  const shutdown = () => server.close()
  process.once('SIGINT', shutdown)
  process.once('SIGTERM', shutdown)
  server.listen(port, host, () => {
    console.log(`Trading Demo listening at http://${host}:${String(port)}`)
  })
}
