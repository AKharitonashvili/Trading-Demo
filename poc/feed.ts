import { setTimeout as delay } from 'node:timers/promises'

const pairs = { 'BTC/USD': 'XBTUSD', 'ETH/USD': 'ETHUSD' } as const
type Pair = keyof typeof pairs
type Candle = { time: number; open: number; high: number; low: number; close: number }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isPair(value: unknown): value is Pair {
  return typeof value === 'string' && Object.hasOwn(pairs, value)
}

function candle(time: number, values: unknown[]): Candle {
  const [open, high, low, close] = values.map((value) =>
    typeof value === 'number' || typeof value === 'string' ? Number(value) : NaN,
  )
  if (
    !Number.isSafeInteger(time) ||
    time <= 0 ||
    time % 60 !== 0 ||
    ![open, high, low, close].every((n) => Number.isFinite(n) && n > 0) ||
    low > Math.min(open, close) ||
    high < Math.max(open, close)
  ) {
    throw new Error('Invalid one-minute candle')
  }
  return { time, open, high, low, close }
}

export function parseHistory(payload: unknown): Candle[] {
  if (
    !isRecord(payload) ||
    !Array.isArray(payload.error) ||
    payload.error.length ||
    !isRecord(payload.result)
  ) {
    throw new Error('Kraken history request failed')
  }
  const rows = Object.entries(payload.result).find(([key]) => key !== 'last')?.[1]
  if (!Array.isArray(rows) || !rows.length) {
    throw new Error('Missing candle history')
  }
  return rows.map((row: unknown) => {
    if (!Array.isArray(row) || typeof row[0] !== 'number') {
      throw new Error('Invalid history row')
    }
    return candle(row[0], row.slice(1, 5))
  })
}

export function parseUpdates(payload: unknown) {
  if (!isRecord(payload)) {
    throw new Error('Invalid Kraken message')
  }
  if (payload.success === false) {
    throw new Error('Subscription rejected')
  }
  if (payload.channel !== 'ohlc' || payload.type !== 'update') {
    return []
  }
  if (!Array.isArray(payload.data)) {
    throw new Error('Missing update')
  }
  return payload.data.map((row: unknown) => {
    if (
      !isRecord(row) ||
      !isPair(row.symbol) ||
      row.interval !== 1 ||
      typeof row.interval_begin !== 'string'
    ) {
      throw new Error('Unexpected candle channel')
    }
    return {
      pair: row.symbol,
      bar: candle(Date.parse(row.interval_begin) / 1000, [row.open, row.high, row.low, row.close]),
    }
  })
}

function collectLive() {
  return new Promise<Map<Pair, Candle>>((resolve, reject) => {
    const socket = new WebSocket('wss://ws.kraken.com/v2')
    const live = new Map<Pair, Candle>()
    const timeout = setTimeout(() => {
      finish(new Error('Timed out waiting for trades'))
    }, 60_000)
    function finish(error?: Error) {
      clearTimeout(timeout)
      socket.onclose = socket.onerror = socket.onmessage = socket.onopen = null
      socket.close()
      if (error) {
        reject(error)
      } else {
        resolve(live)
      }
    }
    socket.onopen = () => {
      socket.send(
        JSON.stringify({
          method: 'subscribe',
          params: { channel: 'ohlc', symbol: Object.keys(pairs), interval: 1, snapshot: false },
        }),
      )
    }
    socket.onerror = () => {
      finish(new Error('Kraken WebSocket connection failed'))
    }
    socket.onclose = (event) => {
      finish(new Error(`Stream ended early, code ${String(event.code)}`))
    }
    socket.onmessage = (event) => {
      try {
        if (typeof event.data !== 'string') {
          throw new Error('Expected a text message')
        }
        for (const { pair, bar } of parseUpdates(JSON.parse(event.data))) {
          live.set(pair, bar)
          console.log('Live', pair, bar.close, new Date(bar.time * 1000).toISOString())
        }
        if (live.size === Object.keys(pairs).length) {
          finish()
        }
      } catch (error) {
        finish(error instanceof Error ? error : new Error('Invalid feed data'))
      }
    }
  })
}

export async function checkFeed() {
  const live = await collectLive()
  for (const [pair, update] of live) {
    const url = 'https://api.kraken.com/0/public/OHLC?interval=1&pair=' + pairs[pair]
    await delay(1100)
    const response = await fetch(url, { signal: AbortSignal.timeout(10_000) })
    if (!response.ok) {
      throw new Error(`History HTTP ${String(response.status)}`)
    }
    const history = parseHistory(await response.json())
    const match = history.find((bar) => bar.time === update.time)
    if (!match || match.open !== update.open) {
      throw new Error('No matching minute and open for ' + pair)
    }
    console.log(JSON.stringify({ pair, count: history.length, update, match }))
  }
  console.log('Kraken check passed for both pairs')
}

if (import.meta.main) {
  checkFeed().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : 'Feed check failed')
    process.exitCode = 1
  })
}
