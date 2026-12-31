import type { TradingPair } from '@trading-demo/contracts'

import { krakenConfig, krakenPairs } from './config/kraken.config.js'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function normalizePairs(payload: unknown): TradingPair[] | null {
  if (
    !isRecord(payload) ||
    !Array.isArray(payload.error) ||
    payload.error.length !== 0 ||
    !isRecord(payload.result)
  ) {
    return null
  }

  const entries = Object.values(payload.result).filter(isRecord)
  const pairs: TradingPair[] = []

  for (const { rest, id, label } of krakenPairs) {
    const entry = entries.find((value) => value.altname === rest)

    if (typeof entry?.status !== 'string' || !entry.status) {
      return null
    }

    if (entry.status === krakenConfig.online) {
      pairs.push({ id, label })
    }
  }

  return pairs
}

export function createKrakenExchange(request = fetch, timeoutMs = krakenConfig.timeoutMs) {
  async function listPairs() {
    try {
      const response = await request(krakenConfig.pairsUrl, {
        signal: AbortSignal.timeout(timeoutMs),
        redirect: 'error',
      })

      if (!response.ok) {
        await response.body?.cancel()

        return null
      }

      return normalizePairs(await response.json())
    } catch {
      return null
    }
  }

  return { listPairs }
}
