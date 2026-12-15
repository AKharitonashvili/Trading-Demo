import { createServer } from 'node:http'
import type { HealthResponse } from '@trading-demo/shared'

import { loadConfig } from './config/env.js'

export function createAppServer() {
  return createServer((request, response) => {
    if (request.method === 'GET' && request.url?.split('?', 1)[0] === '/api/health') {
      const health: HealthResponse = { status: 'ok' }
      response.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
      })
      response.end(JSON.stringify(health))
      return
    }

    response.writeHead(404).end()
  })
}

if (import.meta.main) {
  const { port } = loadConfig(process.env)
  createAppServer().listen(port, '127.0.0.1', () => {
    console.log(`Trading Demo listening at http://127.0.0.1:${String(port)}`)
  })
}
