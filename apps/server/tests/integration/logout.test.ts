import assert from 'node:assert/strict'
import { test } from 'node:test'

import { email, hour, password, skip, startLogin } from '../helpers/login.js'

for (const secure of [false, true]) {
  const mode = secure ? 'production' : 'local'
  await test(`logout in ${mode} mode ends only the current session`, { skip }, async (context) => {
    const { base, origin, post, me, user, advance } = await startLogin(context, secure)

    async function login() {
      const result = await post({ email, password })
      assert.equal(result.status, 200)
      const cookie = result.headers.get('set-cookie')?.split(';')[0]
      assert.ok(cookie)

      return cookie
    }

    function logout(cookie: string, requestOrigin = origin) {
      return fetch(base + 'logout', {
        method: 'POST',
        headers: { cookie, origin: requestOrigin, 'content-type': 'application/json' },
        body: '{}',
        redirect: 'manual',
      })
    }

    const first = await login()
    const second = await login()
    assert.equal((await logout('')).status, 401)
    assert.equal((await logout(first, 'https://other.example')).status, 403)
    assert.equal((await me(first)).status, 200)

    const response = await logout(first)
    assert.equal(response.status, 204)
    assert.equal(await response.text(), '')
    assert.equal(response.headers.get('cache-control'), 'no-store')
    assert.equal(
      response.headers.get('set-cookie'),
      'session=; Path=/; HttpOnly; SameSite=Lax' + (secure ? '; Secure' : '') + '; Max-Age=0',
    )
    assert.equal((await me(first)).status, 401)
    assert.equal((await logout(first)).status, 401)
    const remaining = await me(second)
    assert.equal(remaining.status, 200)
    assert.deepEqual(await remaining.json(), user)
    advance(hour)
    assert.equal((await logout(second)).status, 401)
  })
}
