import type { logFormats, logLevels, requestOutcomes } from '../constants/request-log.constants.js'

export type RequestLogFormat = (typeof logFormats)[keyof typeof logFormats]

export type RequestLogLevel = (typeof logLevels)[keyof typeof logLevels]

export type RequestLog = {
  requestId: string
  method: string
  path: string
  status: number | null
  durationMs: number
  outcome: (typeof requestOutcomes)[keyof typeof requestOutcomes]
}
