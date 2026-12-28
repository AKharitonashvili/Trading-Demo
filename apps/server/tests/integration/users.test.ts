import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { test } from 'node:test'

import { createTestSchema } from '../helpers/db.js'
import { createUsersRepository } from '../../src/modules/auth/repositories/users.repository.js'
import { migrate } from '../../src/infrastructure/database/postgres/migration.runner.js'

await test('user storage in a fresh schema', async (context) => {
  if (process.env.DATABASE_URL === undefined && process.env.TEST_DATABASE_URL === undefined) {
    context.skip('Set both database URLs to test user storage.')

    return
  }

  const { pool, schema, target } = await createTestSchema(context)
  const applied = await migrate(pool, undefined, schema)
  assert.equal(applied[0], '001_users.sql')
  assert.deepEqual(await migrate(pool, undefined, schema), [])
  const users = createUsersRepository(pool, schema)

  await context.test(
    'concurrent email variants create one public user and one conflict',
    async () => {
      const email = 'alex@example.com'
      const results = await Promise.all([
        users.create('  Alex@Example.COM\t', 'fixture-hash-a'),
        users.create(email, 'fixture-hash-b'),
      ])
      const winner = results[0] ?? results[1]
      assert.ok(winner)
      assert.equal(results.filter((result) => result === null).length, 1)
      const expected = { id: winner.id, email }
      assert.deepEqual(winner, expected)
      assert.deepEqual(await users.findById(winner.id), expected)
      const credentials = await users.findCredentialsByEmail(' ALEX@example.com ')
      assert.ok(credentials)
      assert.deepEqual(credentials.user, expected)
      assert.equal(credentials.passwordHash, results[0] ? 'fixture-hash-a' : 'fixture-hash-b')
      const stored = await pool.query(
        `SELECT id, email, created_at IS NOT NULL AS dated FROM ${target}.users WHERE email = $1`,
        [email],
      )
      assert.deepEqual(stored.rows, [{ ...expected, dated: true }])
    },
  )

  await context.test(
    'lookups treat quotes as data and return null for missing accounts',
    async () => {
      const email = "o'brien@example.com"
      const user = await users.create(email, 'fixture-hash')
      assert.ok(user)
      assert.deepEqual((await users.findCredentialsByEmail(email))?.user, user)
      assert.equal(await users.findCredentialsByEmail("' OR true --"), null)
      assert.equal(await users.findById(randomUUID()), null)
    },
  )

  await context.test(
    'SQL enforces canonical emails and nonblank hashes independently',
    async () => {
      const insert = (email: string, hash: string) =>
        pool.query(`INSERT INTO ${target}.users (email, password_hash) VALUES ($1, $2)`, [
          email,
          hash,
        ])

      for (const email of ['', 'UPPER@example.com', ' padded@example.com', 'tab@example.com\t']) {
        await assert.rejects(insert(email, 'fixture-hash'), { code: '23514' })
      }

      await assert.rejects(insert('empty@example.com', ' '), { code: '23514' })
      await insert('unique@example.com', 'fixture-hash')
      await assert.rejects(insert('unique@example.com', 'fixture-hash'), { code: '23505' })
    },
  )
})
