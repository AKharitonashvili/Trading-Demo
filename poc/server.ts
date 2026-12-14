import { createServer } from 'node:http'

import { Pool } from 'pg'

import { checkFeed } from './feed.js'

export function createProbe(checkDatabase: () => Promise<boolean>) {
  return createServer((request, response) => {
    response.setHeader('Cache-Control', 'no-store')
    if (request.url?.split('?')[0] !== '/api/health') {
      response.writeHead(404).end()
      return
    }
    if (request.method !== 'GET') {
      response.writeHead(405, { Allow: 'GET' }).end()
      return
    }

    function sendHealth(connected: boolean) {
      response.writeHead(connected ? 200 : 503, { 'Content-Type': 'application/json' })
      response.end(
        JSON.stringify(
          connected
            ? { status: 'ok', database: 'connected' }
            : { status: 'unavailable', database: 'disconnected' },
        ),
      )
    }
    Promise.resolve()
      .then(checkDatabase)
      .then(sendHealth, () => {
        console.warn('Database health check failed')
        sendHealth(false)
      })
  })
}

if (import.meta.main) {
  const connectionString = process.env.DATABASE_URL
  const port = Number(process.env.PORT ?? 3000)
  if (!connectionString || !/^postgres(ql)?:\/\//.test(connectionString)) {
    throw new Error('DATABASE_URL must be a PostgreSQL connection URL')
  }
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be an integer from 1 to 65535')
  }

  const pool = new Pool({
    connectionString,
    max: 2,
    connectionTimeoutMillis: 5000,
    query_timeout: 5000,
  })
  pool.on('error', () => {
    console.warn('Idle database connection lost')
  })
  const server = createProbe(async () => {
    const result = await pool.query<{ probe: number }>('SELECT 1 AS probe')
    return result.rows[0]?.probe === 1
  })
  server.listen(port, '0.0.0.0', () => {
    console.log('Probe listening on port', port)
  })
  if (process.env.RUN_FEED_PROBE === 'true') {
    checkFeed().catch((error: unknown) => {
      console.warn('Market probe failed:', error instanceof Error ? error.message : 'Unknown error')
    })
  }
  const shutdown = () => {
    server.close(() => {
      pool.end().catch(() => {
        console.error('Failed to close the database pool')
        process.exitCode = 1
      })
    })
  }
  process.once('SIGINT', shutdown)
  process.once('SIGTERM', shutdown)
}
