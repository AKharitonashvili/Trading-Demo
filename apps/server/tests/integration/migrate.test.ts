import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'

import assert from 'node:assert/strict'
import { escapeIdentifier } from 'pg'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { randomUUID } from 'node:crypto'
import { test } from 'node:test'
import { tmpdir } from 'node:os'

import { migrate, migrationFiles } from '../../src/database/migrate.js'

import { createTestPool } from '../helpers/db.js'

await test('migration files must start at 001 and have consecutive, unique numbers', async (context) => {
  const root = await mkdtemp(join(tmpdir(), 'migration-order-'))
  context.after(() => rm(root, { recursive: true, force: true }))
  for (const file of ['002_first.sql', '003_gap.sql', '001_duplicate.sql', 'invalid.sql']) {
    const directory = join(root, file)
    await mkdir(directory)
    await writeFile(join(directory, file), 'SELECT 1')
    if (file !== '002_first.sql') {
      await writeFile(join(directory, '001_first.sql'), 'SELECT 1')
    }
    await assert.rejects(migrationFiles(pathToFileURL(directory)), /consecutive SQL migrations/)
  }
})

await test('migrations serialize, skip applied files and roll back a failed batch', async (context) => {
  if (process.env.DATABASE_URL === undefined && process.env.TEST_DATABASE_URL === undefined) {
    context.skip('Set both database URLs to test migrations.')
    return
  }
  const pool = createTestPool(process.env)
  const schema = 'migration_test_' + randomUUID().replaceAll('-', '')
  const target = escapeIdentifier(schema)
  const root = await mkdtemp(join(tmpdir(), 'migration-test-'))
  const directory = pathToFileURL(root + '/')
  context.after(() => rm(root, { recursive: true, force: true }))
  context.after(async () => {
    try {
      await pool.query(`DROP SCHEMA IF EXISTS ${target} CASCADE`)
    } finally {
      await pool.end()
    }
  })
  await pool.query(`CREATE SCHEMA ${target}`)
  const run = () => migrate(pool, directory, schema)
  const rows = async () =>
    (await pool.query<{ id: number }>(`SELECT id FROM ${target}.items ORDER BY id`)).rows
  assert.deepEqual(await run(), [])
  await pool.query(`COMMENT ON SCHEMA ${target} IS 'existing data'`)
  await assert.rejects(run(), /Refusing to overwrite/)
  await pool.query(`COMMENT ON SCHEMA ${target} IS NULL`)
  await writeFile(new URL('002_insert.sql', directory), 'INSERT INTO items VALUES (1)')
  await writeFile(
    new URL('001_create.sql', directory),
    'CREATE TABLE items (id integer PRIMARY KEY)',
  )
  const batches = await Promise.all([run(), run()])
  assert.deepEqual(batches.flat(), ['001_create.sql', '002_insert.sql'])
  assert.deepEqual(await run(), [])
  assert.deepEqual(await rows(), [{ id: 1 }])

  await writeFile(new URL('003_insert.sql', directory), 'INSERT INTO items VALUES (2)')
  const last = new URL('004_insert.sql', directory)
  await writeFile(last, 'INSERT INTO items VALUES (1)')
  await assert.rejects(run(), /Failed migration: 004_insert.sql/)
  assert.deepEqual(await rows(), [{ id: 1 }])
  await writeFile(last, 'INSERT INTO items VALUES (3)')
  assert.deepEqual(await run(), ['003_insert.sql', '004_insert.sql'])
  assert.deepEqual(await rows(), [{ id: 1 }, { id: 2 }, { id: 3 }])
  await rm(last)
  await assert.rejects(run(), /ahead of the available migrations/)
})
