export type TradingPair = { id: string; label: string }

export type Candle = {
  time: number
  open: number
  high: number
  low: number
  close: number
}

type Channel = { symbol: string; interval: string }

export type Subscribe = Channel & { type: 'subscribe' }

export type MarketEvent = Channel &
  ({ type: 'candle'; candle: Candle } | { type: 'status'; state: 'live' | 'stale' })
