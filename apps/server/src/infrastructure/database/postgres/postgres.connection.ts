import { Pool } from 'pg'

import type { DatabaseUrlName } from './models/database.model.js'

const connectionTimeoutMillis = 5000

export function databaseUrl(value: string | undefined, name: DatabaseUrlName) {
  const url = value && URL.parse(value)

  if (
    !url ||
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    !url.hostname ||
    !/^\/[\w.-]+$/.test(url.pathname) ||
    url.hash
  ) {
    throw new Error(`Invalid or missing ${name}. Expected a PostgreSQL URL with a database name.`)
  }

  return url
}

export function createPool(url: URL) {
  const pool = new Pool({ connectionString: url.href, connectionTimeoutMillis })
  pool.on('error', () => {
    console.error('An idle PostgreSQL connection failed.')
  })

  return pool
}

export async function connectDatabase(value: string) {
  const pool = createPool(databaseUrl(value, 'DATABASE_URL'))

  try {
    await pool.query('SELECT 1')

    return pool
  } catch {
    await pool.end()
    throw new Error('PostgreSQL connection failed. Check DATABASE_URL and database availability.')
  }
}
