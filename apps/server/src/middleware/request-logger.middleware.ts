import { randomUUID } from 'node:crypto'
import type { ServerResponse } from 'node:http'

import { logRequest } from '../infrastructure/logging/request.logger.js'
import { requestOutcomes } from '../shared/constants/request-log.constants.js'
import type { RequestLog, RequestLogFormat } from '../shared/models/request-log.model.js'

export function observeRequest(
  response: ServerResponse,
  path: string | null,
  format: RequestLogFormat,
) {
  const started = performance.now()
  const requestId = randomUUID()
  const method = response.req.method ?? 'unknown'
  response.setHeader('X-Request-Id', requestId)

  function record() {
    response.off('finish', record)
    response.off('close', record)

    const entry: RequestLog = {
      requestId,
      method,
      path: path ?? 'unmatched',
      status: response.headersSent ? response.statusCode : null,
      durationMs: Math.round(performance.now() - started),
      outcome: response.writableFinished ? requestOutcomes.completed : requestOutcomes.interrupted,
    }

    logRequest(entry, format)
  }

  response.once('finish', record)
  response.once('close', record)
}
