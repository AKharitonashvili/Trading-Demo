import { escapeIdentifier, type Pool } from 'pg'

type SessionRow = { user_id: string; expires_at: Date }
type Refresh = { expiresAt: Date; refreshBefore: Date }
const absoluteDeadline = "created_at + INTERVAL '24 hours'"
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

  async function refreshActive(tokenDigest: Buffer, now: Date, refresh: Refresh) {
    const result = await pool.query<SessionRow>(
      `UPDATE ${sessions}
       SET expires_at = LEAST($3, ${absoluteDeadline})
       WHERE token_digest = $1 AND expires_at > $2
         AND expires_at <= $4 AND expires_at < ${absoluteDeadline}
       RETURNING user_id, expires_at`,
      [tokenDigest, now, refresh.expiresAt, refresh.refreshBefore],
    )
    return result.rows[0]
  }

  async function findActive(tokenDigest: Buffer, now: Date, refresh?: Refresh) {
    const updated = refresh && (await refreshActive(tokenDigest, now, refresh))
    if (updated) {
      return { userId: updated.user_id, tokenDigest, expiresAt: updated.expires_at }
    }
    const result = await pool.query<SessionRow>(
      `SELECT user_id, LEAST(expires_at, ${absoluteDeadline}) AS expires_at FROM ${sessions}
       WHERE token_digest = $1 AND expires_at > $2 AND ${absoluteDeadline} > $2`,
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
