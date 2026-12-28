import { escapeIdentifier } from 'pg'
import { randomUUID } from 'node:crypto'
import type { TestContext } from 'node:test'

import {
  createPool,
  databaseUrl,
} from '../../src/infrastructure/database/postgres/postgres.connection.js'

export function createTestPool(env: NodeJS.ProcessEnv) {
  const test = databaseUrl(env.TEST_DATABASE_URL, 'TEST_DATABASE_URL')
  const development = databaseUrl(env.DATABASE_URL, 'DATABASE_URL')

  if (test.pathname === development.pathname) {
    throw new Error('TEST_DATABASE_URL must use a different database name from DATABASE_URL.')
  }

  return createPool(test)
}

export async function createTestSchema(context: TestContext) {
  const pool = createTestPool(process.env)
  const schema = 'test_' + randomUUID().replaceAll('-', '')
  const target = escapeIdentifier(schema)
  context.after(async () => {
    try {
      await pool.query(`DROP SCHEMA IF EXISTS ${target} CASCADE`)
    } finally {
      await pool.end()
    }
  })
  await pool.query(`CREATE SCHEMA ${target}`)

  return { pool, schema, target }
}
