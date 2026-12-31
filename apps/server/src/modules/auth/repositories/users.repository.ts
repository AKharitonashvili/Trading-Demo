import { escapeIdentifier, type Pool } from 'pg'

import type { CredentialRow } from '../models/user.model.js'
import { normalizeEmail } from '../validators/account.validator.js'
import type { PublicUser } from '@trading-demo/contracts'

export function createUsersRepository(pool: Pool, schema = 'public') {
  const users = escapeIdentifier(schema) + '.users'

  async function create(email: string, passwordHash: string) {
    const result = await pool.query<PublicUser>(
      `INSERT INTO ${users} (email, password_hash) VALUES ($1, $2)
       ON CONFLICT (email) DO NOTHING
       RETURNING id, email`,
      [normalizeEmail(email), passwordHash],
    )

    return result.rows[0] ?? null
  }

  async function findById(id: string) {
    const result = await pool.query<PublicUser>(`SELECT id, email FROM ${users} WHERE id = $1`, [
      id,
    ])

    return result.rows[0] ?? null
  }

  async function findCredentialsByEmail(email: string) {
    const result = await pool.query<CredentialRow>(
      `SELECT id, email, password_hash FROM ${users} WHERE email = $1`,
      [normalizeEmail(email)],
    )
    const row = result.rows[0]

    if (!row) {
      return null
    }

    return { user: { id: row.id, email: row.email }, passwordHash: row.password_hash }
  }

  return { create, findById, findCredentialsByEmail }
}
