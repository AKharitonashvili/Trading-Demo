import { escapeIdentifier, escapeLiteral, type Pool, type PoolClient } from 'pg'
import { readdir, readFile } from 'node:fs/promises'

import { createPool, databaseUrl } from './postgres.connection.js'

import type { SchemaVersionRow } from './models/database.model.js'

const migrations = new URL(
  '../../../../../src/infrastructure/database/postgres/migrations/',
  import.meta.url,
)
const versionPrefix = 'trading-demo:'

export async function migrationFiles(directory: URL) {
  const files = (await readdir(directory)).filter((file) => /\.sql$/i.test(file)).sort()

  for (const [index, file] of files.entries()) {
    if (!/^\d{3}_[a-z][a-z0-9_]*\.sql$/.test(file) || Number(file.slice(0, 3)) !== index + 1) {
      throw new Error(`Expected consecutive SQL migrations starting at 001. Check ${file}.`)
    }
  }

  return files
}

async function schemaVersion(client: PoolClient, schema: string) {
  const result = await client.query<SchemaVersionRow>(
    "SELECT obj_description(oid, 'pg_namespace') AS comment FROM pg_namespace WHERE nspname = $1",
    [schema],
  )
  const comment = result.rows[0]?.comment

  if (comment === undefined) {
    throw new Error('Migration schema does not exist.')
  }

  if (comment === null || comment === 'standard public schema') {
    return 0
  }

  const version = comment.slice(versionPrefix.length)

  if (!comment.startsWith(versionPrefix) || !/^[1-9]\d{0,2}$/.test(version)) {
    throw new Error('Unrecognized schema comment. Refusing to overwrite it.')
  }

  return Number(version)
}

async function applyFile(client: PoolClient, directory: URL, file: string) {
  const sql = await readFile(new URL(file, directory), 'utf8')

  if (!sql.trim()) {
    throw new Error(`Empty migration: ${file}`)
  }

  try {
    await client.query(sql)
  } catch (cause) {
    throw new Error(`Failed migration: ${file}`, { cause })
  }
}

export async function migrate(pool: Pool, directory = migrations, schema = 'public') {
  const files = await migrationFiles(directory)
  const client = await pool.connect()

  try {
    await client.query('BEGIN')
    await client.query("SELECT pg_advisory_xact_lock(hashtext('trading-demo:migrate'))")
    const current = await schemaVersion(client, schema)

    if (current > files.length) {
      throw new Error('Database version is ahead of the available migrations.')
    }

    const pending = files.slice(current)

    if (pending.length > 0) {
      const target = escapeIdentifier(schema)
      await client.query(`SET LOCAL search_path TO ${target}`)

      for (const file of pending) {
        await applyFile(client, directory, file)
      }

      const comment = escapeLiteral(versionPrefix + String(files.length))
      await client.query(`COMMENT ON SCHEMA ${target} IS ${comment}`)
    }

    await client.query('COMMIT')

    return pending
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}

if (import.meta.main) {
  const pool = createPool(databaseUrl(process.env.DATABASE_URL, 'DATABASE_URL'))

  try {
    const applied = await migrate(pool)
    console.log(applied.length ? 'Applied ' + applied.join(', ') : 'No pending migrations.')
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'Migration failed.')
    process.exitCode = 1
  } finally {
    await pool.end()
  }
}
