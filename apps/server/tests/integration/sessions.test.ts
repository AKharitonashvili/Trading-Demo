import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { test } from 'node:test'

import { createSessionService } from '../../src/modules/auth/services/session.service.js'
import { createSessionsRepository } from '../../src/modules/auth/repositories/sessions.repository.js'
import { createTestSchema } from '../helpers/db.js'
import { createUsersRepository } from '../../src/modules/auth/repositories/users.repository.js'
import { migrate } from '../../src/infrastructure/database/postgres/migration.runner.js'
import type { StoredDigestRow } from './models/database-fixtures.model.js'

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
      const stored = await pool.query<StoredDigestRow>(`SELECT * FROM ${target}.sessions`)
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
    assert.equal(await sessions.resolve(first.token, 'user'), null)
    assert.equal((await sessions.resolve(second.token))?.userId, alex.id)
    assert.equal((await sessions.resolve(other.token))?.userId, sam.id)
  })

  await context.test('deleting an account removes only its sessions', async () => {
    await pool.query(`DELETE FROM ${target}.users WHERE id = $1`, [sam.id])
    assert.equal(await sessions.resolve(other.token), null)
    assert.equal((await sessions.resolve(second.token))?.userId, alex.id)
  })

  await context.test(
    'passive checks do not extend idle expiry and activity cannot revive an expired session',
    async () => {
      time = second.expiresAt.getTime() - 1
      assert.ok(await sessions.resolve(second.token))
      time += 1
      assert.equal(await sessions.resolve(second.token), null)
      assert.equal(await sessions.resolve(second.token, 'user'), null)
      time += 1
      assert.equal(await sessions.resolve(second.token), null)
      assert.equal((await pool.query(`SELECT user_id FROM ${target}.sessions`)).rowCount, 1)
    },
  )

  await context.test(
    'activity refreshes only the current device at five-minute intervals',
    async () => {
      const start = time
      const minute = 60_000
      const device = await sessions.issue(alex.id)
      const idleDevice = await sessions.issue(alex.id)
      const active = () => sessions.resolve(device.token, 'user')
      time = start + 5 * minute - 1
      assert.deepEqual((await active())?.expiresAt, device.expiresAt)
      time += 1
      const concurrent = await Promise.all([active(), active()])

      for (const session of concurrent) {
        assert.equal(session?.expiresAt.getTime(), start + 65 * minute)
      }

      time = start + 9 * minute
      assert.equal((await active())?.expiresAt.getTime(), start + 65 * minute)
      time = start + 60 * minute
      assert.equal(await sessions.resolve(idleDevice.token, 'user'), null)
      assert.equal((await sessions.resolve(device.token))?.expiresAt.getTime(), start + 65 * minute)
      assert.equal((await active())?.expiresAt.getTime(), start + 120 * minute)
      time = start + 120 * minute
      assert.equal(await active(), null)
    },
  )

  await context.test('regular activity cannot extend a session past 24 hours', async () => {
    const start = time
    const hour = 3_600_000
    const deadline = start + 24 * hour
    const device = await sessions.issue(alex.id)
    const active = () => sessions.resolve(device.token, 'user')

    for (time = start + hour / 2; time < deadline; time += hour / 2) {
      assert.equal((await active())?.expiresAt.getTime(), Math.min(time + hour, deadline))
    }

    time = deadline - 1
    assert.equal((await active())?.expiresAt.getTime(), deadline)
    time = deadline
    assert.equal(await active(), null)
    assert.equal(await sessions.resolve(device.token), null)
  })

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
