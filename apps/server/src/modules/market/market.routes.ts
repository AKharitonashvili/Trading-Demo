import { apiRoutes } from '../../config/api-routes.config.js'
import type { MarketOptions } from './models/market.model.js'
import { requireSession } from '../../middleware/session.middleware.js'
import type { Router } from '../../shared/models/router.model.js'
import { sendJson } from '../../core/http/http.response.js'
import { RequestError, requestErrorCodes } from '../../core/http/http.errors.js'

export function registerMarketRoutes(router: Router, { sessions, exchange }: MarketOptions) {
  router.get(apiRoutes.market.symbols, async (request, response) => {
    await requireSession(request, sessions)
    const pairs = await exchange.listPairs()

    if (!pairs) {
      throw new RequestError(requestErrorCodes.SERVICE_UNAVAILABLE)
    }

    sendJson(response, 200, pairs)
  })
}
