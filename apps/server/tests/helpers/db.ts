import { createPool, databaseUrl } from '../../src/database/connection.js'

export function createTestPool(env: NodeJS.ProcessEnv) {
  const test = databaseUrl(env.TEST_DATABASE_URL, 'TEST_DATABASE_URL')
  const development = databaseUrl(env.DATABASE_URL, 'DATABASE_URL')
  if (test.pathname === development.pathname) {
    throw new Error('TEST_DATABASE_URL must use a different database name from DATABASE_URL.')
  }
  return createPool(test)
}
