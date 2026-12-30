import type { SessionService } from '../../auth/models/auth.model.js'
import type { TradingPair } from '@trading-demo/shared'

export type MarketOptions = {
  sessions: SessionService | undefined
  exchange: { listPairs(): Promise<TradingPair[] | null> }
}
