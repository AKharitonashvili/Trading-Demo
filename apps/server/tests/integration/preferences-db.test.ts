import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { test } from 'node:test'

import { createPreferencesRepository } from '../../src/modules/preferences/repositories/preferences.repository.js'
import { createTestSchema } from '../helpers/db.js'
import { createUsersRepository } from '../../src/modules/auth/repositories/users.repository.js'
import { migrate } from '../../src/infrastructure/database/postgres/migration.runner.js'

const skip = process.env.DATABASE_URL === undefined && process.env.TEST_DATABASE_URL === undefined

await test('preferences follow the account lifecycle', { skip }, async (context) => {
  const { pool, schema, target } = await createTestSchema(context)
  const applied = await migrate(pool, undefined, schema)
  assert.ok(applied.includes('003_preferences.sql'))
  assert.deepEqual(await migrate(pool, undefined, schema), [])
  const users = createUsersRepository(pool, schema)
  const preferences = createPreferencesRepository(pool, schema)
  const first = await users.create('first@example.com', 'fixture-hash')
  const second = await users.create('second@example.com', 'fixture-hash')
  assert.ok(first && second)
  const defaults = { theme: 'system', language: 'en' }
  assert.deepEqual(await preferences.get(first.id), defaults)
  assert.equal((await pool.query(`SELECT 1 FROM ${target}.preferences`)).rowCount, 0)

  await Promise.all([
    preferences.update(first.id, { theme: 'dark' }),
    preferences.update(first.id, { language: 'ka' }),
  ])
  assert.deepEqual(await preferences.get(first.id), { theme: 'dark', language: 'ka' })
  assert.deepEqual(await preferences.get(second.id), defaults)
  assert.deepEqual(await preferences.update(second.id, { language: 'ru' }), {
    theme: 'system',
    language: 'ru',
  })
  assert.deepEqual(await preferences.update(first.id, { theme: 'light' }), {
    theme: 'light',
    language: 'ka',
  })
  await pool.query(`DELETE FROM ${target}.users WHERE id = $1`, [first.id])
  const remaining = await pool.query(`SELECT user_id, language FROM ${target}.preferences`)
  assert.deepEqual(remaining.rows, [{ user_id: second.id, language: 'ru' }])
})

await test(
  'PostgreSQL enforces preference defaults, ownership and allowed values',
  { skip },
  async (context) => {
    const { pool, schema, target } = await createTestSchema(context)
    await migrate(pool, undefined, schema)
    const user = await createUsersRepository(pool, schema).create(
      'user@example.com',
      'fixture-hash',
    )
    assert.ok(user)
    const insert = (id: string) =>
      pool.query(
        `INSERT INTO ${target}.preferences (user_id) VALUES ($1) RETURNING theme, language`,
        [id],
      )
    assert.deepEqual((await insert(user.id)).rows, [{ theme: 'system', language: 'en' }])
    await assert.rejects(insert(user.id), { code: '23505' })
    await assert.rejects(insert(randomUUID()), { code: '23503' })

    for (const [theme, language] of [
      ['auto', 'en'],
      ['light', 'fr'],
    ]) {
      await assert.rejects(
        pool.query(
          `UPDATE ${target}.preferences SET theme = $1, language = $2 WHERE user_id = $3`,
          [theme, language, user.id],
        ),
        { code: '23514' },
      )
    }
  },
)
