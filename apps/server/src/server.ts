import type { HealthResponse } from '@trading-demo/shared'
import { createServer, type ServerResponse } from 'node:http'

import { connectDatabase } from './database/connection.js'
import { createRouter } from './core/router.js'
import { loadConfig } from './config/env.js'

import { missingPage, registerPageRoutes } from './modules/pages/pages.routes.js'

function sendJson(response: ServerResponse, status: number, body: object) {
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  })
  response.end(JSON.stringify(body))
}

export function createAppServer() {
  const router = createRouter()
  registerPageRoutes(router)
  router.get('/api/health', (_request, response) => {
    const health: HealthResponse = { status: 'ok' }
    sendJson(response, 200, health)
  })

  return createServer((request, response) => {
    const url = request.url ?? ''
    const route = router.match(request.method ?? '', url)
    if ('handler' in route) {
      route.handler(request, response)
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
  const { port, databaseUrl } = loadConfig(process.env)
  const pool = databaseUrl === undefined ? undefined : await connectDatabase(databaseUrl)
  const server = createAppServer()
  server.once('close', () => {
    pool?.end().catch(() => {
      console.error('Unable to close the PostgreSQL pool.')
      process.exitCode = 1
    })
  })
  const shutdown = () => server.close()
  process.once('SIGINT', shutdown)
  process.once('SIGTERM', shutdown)
  server.listen(port, '127.0.0.1', () => {
    console.log(`Trading Demo listening at http://127.0.0.1:${String(port)}`)
  })
}
