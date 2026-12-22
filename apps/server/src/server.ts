import type { HealthResponse } from '@trading-demo/shared'
import { createServer, type ServerResponse } from 'node:http'

import { connectDatabase } from './database/connection.js'
import { createRouter } from './core/router.js'
import { loadConfig } from './config/env.js'
import { readWriteBody } from './middleware/body.js'
import { RateLimitError, RequestError } from './core/errors.js'

import { missingPage, registerPageRoutes } from './modules/pages/pages.routes.js'

function sendJson(response: ServerResponse, status: number, body: object) {
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  })
  response.end(JSON.stringify(body))
}

function sendWriteError(response: ServerResponse, error: unknown) {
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
    if ('handler' in route) {
      if (request.method === 'GET') {
        route.handler(request, response)
        return
      }
      readWriteBody(request, appOrigin)
        .then(route.handler.bind(undefined, request, response))
        .catch((error: unknown) => {
          sendWriteError(response, error)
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
  const server = createAppServer(appOrigin)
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
