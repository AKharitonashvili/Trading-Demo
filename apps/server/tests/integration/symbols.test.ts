import assert from 'node:assert/strict'
import { once } from 'node:events'
import { test } from 'node:test'

import { createAppServer } from '../../src/app.js'
import { createKrakenExchange } from '../../src/infrastructure/exchanges/exchange.adapter.js'
import { createRouter } from '../../src/core/http/http.router.js'
import { createSessionService } from '../../src/modules/auth/services/session.service.js'
import { krakenPairsResponse } from '../fixtures/kraken-pairs.js'
import { registerMarketRoutes } from '../../src/modules/market/market.routes.js'

await test('market symbols', { timeout: 5000 }, async (context) => {
  let now = 0
  const sessions = createSessionService(
    {
      create: () => assert.fail('Listing pairs must not create a session'),
      revoke: () => assert.fail('Listing pairs must not revoke a session'),
      findActive: (tokenDigest, _time, refresh) => {
        assert.equal(refresh, undefined)

        return Promise.resolve({ tokenDigest, userId: 'user', expiresAt: new Date(1000) })
      },
    },
    () => now,
  )
  let request: typeof fetch = () => Promise.resolve(Response.json(krakenPairsResponse))
  const upstream = context.mock.fn<typeof fetch>((input, options) => request(input, options))
  const router = createRouter()
  registerMarketRoutes(router, { sessions, exchange: createKrakenExchange(upstream, 50) })
  const server = createAppServer(undefined, router, sessions)
  context.after(() => {
    server.close()
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  assert.ok(address && typeof address === 'object')
  const url = 'http://127.0.0.1:' + String(address.port) + '/api/market/symbols'
  const session = 'session=' + 'a'.repeat(64)
  const unavailable = { error: { code: 'SERVICE_UNAVAILABLE' } }

  async function expectSymbols(status: number, expected: object, cookie = session) {
    const response = await fetch(url, { headers: { cookie } })
    assert.equal(response.status, status)
    assert.equal(response.headers.get('cache-control'), 'no-store')
    assert.deepEqual(await response.json(), expected)
  }

  await context.test('rejects guests and expired sessions before contacting Kraken', async () => {
    const unauthorized = { error: { code: 'UNAUTHORIZED' } }
    await expectSymbols(401, unauthorized, '')
    await expectSymbols(401, unauthorized, 'session=invalid')
    now = 1000
    await expectSymbols(401, unauthorized)
    now = 0
    assert.equal(upstream.mock.callCount(), 0)
  })

  await context.test('maps captured Kraken metadata into stable dashboard pairs', async () => {
    await expectSymbols(200, [
      { id: 'BTC-USD', label: 'BTC/USD' },
      { id: 'ETH-USD', label: 'ETH/USD' },
    ])
    assert.equal(
      upstream.mock.calls[0]?.arguments[0],
      'https://api.kraken.com/0/public/AssetPairs?pair=XBTUSD,ETHUSD',
    )
  })

  await context.test('omits unavailable and unsupported pairs', async () => {
    request = () =>
      Promise.resolve(
        Response.json({
          error: [],
          result: {
            ...krakenPairsResponse.result,
            XETHZUSD: { altname: 'ETHUSD', status: 'cancel_only' },
            EXTRA: { altname: 'EXTRA', status: 'online' },
          },
        }),
      )
    await expectSymbols(200, [{ id: 'BTC-USD', label: 'BTC/USD' }])
  })

  await context.test('hides upstream errors and rejects malformed results', async () => {
    for (const response of [
      new Response('private details', { status: 429 }),
      new Response('invalid JSON'),
      Response.json({ ...krakenPairsResponse, error: ['provider details'] }),
      Response.json({ error: [], result: {} }),
      Response.json({
        error: [],
        result: { ...krakenPairsResponse.result, XXBTZUSD: { altname: 'XBTUSD', status: 42 } },
      }),
    ]) {
      request = () => Promise.resolve(response)
      await expectSymbols(503, unavailable)
    }
  })

  await context.test('aborts a stalled exchange request', async () => {
    let aborted = false
    request = (_input, options) =>
      new Promise((_resolve, reject) => {
        options?.signal?.addEventListener(
          'abort',
          () => {
            aborted = true
            reject(new Error('timeout'))
          },
          { once: true },
        )
      })
    await expectSymbols(503, unavailable)
    assert.equal(aborted, true)
  })
})
