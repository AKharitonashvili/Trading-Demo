import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { test } from 'node:test'

import { createSessionService } from '../../src/modules/auth/session.service.js'
import { createSessionsRepository } from '../../src/modules/auth/sessions.repository.js'
import { createTestSchema } from '../helpers/db.js'
import { createUsersRepository } from '../../src/modules/auth/users.repository.js'
import { migrate } from '../../src/database/migrate.js'

await test('persist independent sessions and enforce expiration and revocation', async (context) => {
  if (process.env.DATABASE_URL === undefined && process.env.TEST_DATABASE_URL === undefined) {
    context.skip('Set both database URLs to test sessions.')
    return
  }
  const { pool, schema, target } = await createTestSchema(context)
  const applied = await migrate(pool, undefined, schema)
  assert.ok(applied.includes('002_sessions.sql'))
  assert.deepEqual(await migrate(pool, undefined, schema), [])
  const users = createUsersRepository(pool, schema)
  const alex = await users.create('alex@example.com', 'fixture-hash')
  const sam = await users.create('sam@example.com', 'fixture-hash')
  assert.ok(alex && sam)

  let time = Date.UTC(2026, 0, 1)
  const repository = createSessionsRepository(pool, schema)
  const sessions = createSessionService(repository, () => time)
  const first = await sessions.issue(alex.id)
  const second = await sessions.issue(alex.id)
  const other = await sessions.issue(sam.id)
  assert.equal(new Set([first.token, second.token, other.token]).size, 3)
  assert.equal(first.expiresAt.getTime(), time + 3_600_000)

  await context.test(
    'only digests persist and a new service can resolve the original tokens',
    async () => {
      const stored = await pool.query<{ token_digest: Buffer }>(`SELECT * FROM ${target}.sessions`)
      assert.equal(stored.rowCount, 3)
      const restarted = createSessionService(createSessionsRepository(pool, schema), () => time)
      for (const [issued, user] of [
        [first, alex],
        [second, alex],
        [other, sam],
      ] as const) {
        const tokenDigest = createHash('sha256').update(issued.token).digest()
        assert.ok(stored.rows.some((row) => row.token_digest.equals(tokenDigest)))
        assert.ok(!JSON.stringify(stored.rows).includes(issued.token))
        assert.deepEqual(await restarted.resolve(issued.token), {
          userId: user.id,
          tokenDigest,
          expiresAt: issued.expiresAt,
        })
      }
      for (const invalid of [
        undefined,
        null,
        42,
        '',
        first.token + 'x',
        'z'.repeat(64),
        '0'.repeat(64),
      ]) {
        assert.equal(await restarted.resolve(invalid), null)
      }
    },
  )

  await context.test('revoking one device leaves other sessions active', async () => {
    const active = await sessions.resolve(first.token)
    assert.ok(active)
    await sessions.revoke(active.tokenDigest)
    await sessions.revoke(active.tokenDigest)
    assert.equal(await sessions.resolve(first.token), null)
    assert.equal((await sessions.resolve(second.token))?.userId, alex.id)
    assert.equal((await sessions.resolve(other.token))?.userId, sam.id)
  })

  await context.test('deleting an account removes only its sessions', async () => {
    await pool.query(`DELETE FROM ${target}.users WHERE id = $1`, [sam.id])
    assert.equal(await sessions.resolve(other.token), null)
    assert.equal((await sessions.resolve(second.token))?.userId, alex.id)
  })

  await context.test(
    'expiry is absolute even after a lookup just before the deadline',
    async () => {
      time = second.expiresAt.getTime() - 1
      assert.ok(await sessions.resolve(second.token))
      time += 1
      assert.equal(await sessions.resolve(second.token), null)
      time += 1
      assert.equal(await sessions.resolve(second.token), null)
      assert.equal((await pool.query(`SELECT user_id FROM ${target}.sessions`)).rowCount, 1)
    },
  )

  await context.test('the database rejects invalid lifetimes and digest sizes', async () => {
    const start = new Date(time)
    await assert.rejects(repository.create(alex.id, Buffer.alloc(32), start, start), {
      code: '23514',
    })
    await assert.rejects(repository.create(alex.id, Buffer.alloc(1), start, new Date(time + 1)), {
      code: '23514',
    })
  })
})
