import { randomUUID } from 'node:crypto'
import type { ServerResponse } from 'node:http'

import { logRequest } from '../infrastructure/logging/request.logger.js'

export function observeRequest(response: ServerResponse, path: string | null) {
  const started = performance.now()
  const requestId = randomUUID()
  const method = response.req.method ?? 'unknown'
  response.setHeader('X-Request-Id', requestId)

  function record() {
    response.off('finish', record)
    response.off('close', record)
    logRequest({
      requestId,
      method,
      path: path ?? 'unmatched',
      status: response.headersSent ? response.statusCode : null,
      durationMs: Math.round(performance.now() - started),
      outcome: response.writableFinished ? 'completed' : 'interrupted',
    })
  }

  response.once('finish', record)
  response.once('close', record)
}
