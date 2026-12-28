import { connectDatabase } from './infrastructure/database/postgres/postgres.connection.js'
import { createApp } from './app.js'
import { loadConfig } from './config/environment.config.js'

if (import.meta.main) {
  const { host, port, urlHost, databaseUrl, appOrigin } = loadConfig(process.env)
  const pool = databaseUrl === undefined ? undefined : await connectDatabase(databaseUrl)
  const server = createApp(appOrigin, pool, process.env)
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
    console.log(`Trading Demo listening at http://${urlHost}:${String(port)}`)
  })
}
