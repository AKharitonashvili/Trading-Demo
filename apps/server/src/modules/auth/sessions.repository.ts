import { escapeIdentifier, type Pool } from 'pg'

type SessionRow = { user_id: string; expires_at: Date }
export type SessionsRepository = ReturnType<typeof createSessionsRepository>

export function createSessionsRepository(pool: Pool, schema = 'public') {
  const sessions = escapeIdentifier(schema) + '.sessions'

  async function create(userId: string, tokenDigest: Buffer, createdAt: Date, expiresAt: Date) {
    await pool.query(
      `INSERT INTO ${sessions} (user_id, token_digest, created_at, expires_at)
       VALUES ($1, $2, $3, $4)`,
      [userId, tokenDigest, createdAt, expiresAt],
    )
  }

  async function findActive(tokenDigest: Buffer, now: Date) {
    const result = await pool.query<SessionRow>(
      `SELECT user_id, expires_at FROM ${sessions}
       WHERE token_digest = $1 AND expires_at > $2`,
      [tokenDigest, now],
    )
    const row = result.rows[0]
    if (!row) {
      return null
    }
    return { userId: row.user_id, tokenDigest, expiresAt: row.expires_at }
  }

  async function revoke(tokenDigest: Buffer) {
    await pool.query(`DELETE FROM ${sessions} WHERE token_digest = $1`, [tokenDigest])
  }

  return { create, findActive, revoke }
}
