import assert from 'node:assert/strict'
import { test } from 'node:test'

import { connectDatabase } from '../../src/infrastructure/database/postgres/postgres.connection.js'
import { createTestPool } from '../helpers/db.js'

const development = 'postgresql://localhost/trading_demo'

await test('database tests require both URLs and reject the development database before connecting', () => {
  assert.throws(() => createTestPool({ DATABASE_URL: development }), /missing TEST_DATABASE_URL/)
  assert.throws(() => createTestPool({ TEST_DATABASE_URL: development }), /missing DATABASE_URL/)

  for (const url of [development, 'postgres://other@127.0.0.1:5432/trading_demo?sslmode=require']) {
    assert.throws(
      () => createTestPool({ DATABASE_URL: development, TEST_DATABASE_URL: url }),
      /different database name/,
    )
  }
})

await test('invalid PostgreSQL configuration fails without exposing the input', async () => {
  for (const value of ['', 'private-test-value', 'https://localhost/db', 'postgres://localhost/']) {
    await assert.rejects(connectDatabase(value), {
      message: 'Invalid or missing DATABASE_URL. Expected a PostgreSQL URL with a database name.',
    })
  }
})

await test('query the isolated PostgreSQL database and close the pool', async (context) => {
  if (process.env.DATABASE_URL === undefined && process.env.TEST_DATABASE_URL === undefined) {
    context.skip('Set DATABASE_URL and TEST_DATABASE_URL to run the PostgreSQL check.')

    return
  }

  const pool = createTestPool(process.env)

  try {
    const result = await pool.query('SELECT 1 AS value, current_database() AS name')
    const expectedName = new URL(process.env.TEST_DATABASE_URL ?? '').pathname.slice(1)
    assert.deepEqual(result.rows, [{ value: 1, name: expectedName }])
  } finally {
    await pool.end()
  }

  assert.equal(pool.totalCount, 0)
})
