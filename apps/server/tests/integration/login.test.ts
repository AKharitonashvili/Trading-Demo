import assert from 'node:assert/strict'
import { test } from 'node:test'

import { email, hour, password, skip, startLogin } from '../helpers/login.js'

await test(
  'login returns public identity and a passive cookie replay fails at idle expiry',
  { skip },
  async (context) => {
    const { post, me, advance, user } = await startLogin(context)
    const result = await post({ email: ' Alex@EXAMPLE.com ', password })
    assert.equal(result.status, 200)
    assert.equal(result.headers.get('cache-control'), 'no-store')
    assert.deepEqual(await result.json(), user)
    const header = result.headers.get('set-cookie')
    assert.ok(header)
    assert.match(header, /^session=[a-f0-9]{64}; Path=\/; HttpOnly; SameSite=Lax$/)
    const cookie = header.split(';')[0]
    assert.ok(cookie)

    for (const invalid of [undefined, 'session=bad', 'other_' + cookie, cookie + '; ' + cookie]) {
      assert.equal((await me(invalid)).status, 401)
    }

    advance(hour - 1)
    const current = await me('theme=dark; ' + cookie)
    assert.equal(current.status, 200)
    assert.equal(current.headers.get('cache-control'), 'no-store')
    assert.deepEqual(await current.json(), user)
    advance(1)
    const expired = await me(cookie)
    assert.equal(expired.status, 401)
    assert.deepEqual(await expired.json(), { error: { code: 'UNAUTHORIZED' } })
  },
)

await test(
  'production login sets Secure and a revoked cookie fails immediately',
  { skip },
  async (context) => {
    const { post, me, sessions } = await startLogin(context, true)
    const result = await post({ email, password })
    const header = result.headers.get('set-cookie')
    assert.ok(header)
    assert.match(header, /^session=[a-f0-9]{64}; Path=\/; HttpOnly; SameSite=Lax; Secure$/)
    const cookie = header.split(';')[0]
    assert.ok(cookie)
    const session = await sessions.resolve(cookie.slice('session='.length))
    assert.ok(session)
    await sessions.revoke(session.tokenDigest)
    assert.equal((await me(cookie)).status, 401)
  },
)

await test(
  'login hides account existence and shares the registration limit',
  { skip },
  async (context) => {
    const { post, me, pool, target } = await startLogin(context)
    assert.equal((await post({ email, password }, 'login', 'https://other.example')).status, 403)

    for (const body of [
      { email, password: 'WrongPassword' },
      { email: 'unknown@example.com', password },
      {},
      null,
    ]) {
      const failed = await post(body)
      assert.equal(failed.status, 401)
      assert.equal(failed.headers.get('set-cookie'), null)
      assert.deepEqual(await failed.json(), { error: { code: 'INVALID_CREDENTIALS' } })
    }

    assert.equal((await me()).status, 401)
    assert.equal((await post({}, 'register')).status, 400)
    const limited = await post({ email, password })
    assert.equal(limited.status, 429)
    assert.ok(Number(limited.headers.get('retry-after')) > 0)
    assert.equal((await pool.query(`SELECT 1 FROM ${target}.sessions`)).rowCount, 0)
  },
)
