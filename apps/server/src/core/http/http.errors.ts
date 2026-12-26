import type { RequestErrorCode } from '@trading-demo/shared'

const statusByCode: Record<RequestErrorCode, number> = {
  INVALID_JSON: 400,
  INVALID_INPUT: 400,
  INVALID_CREDENTIALS: 401,
  UNAUTHORIZED: 401,
  INVALID_ORIGIN: 403,
  EMAIL_IN_USE: 409,
  PAYLOAD_TOO_LARGE: 413,
  UNSUPPORTED_MEDIA_TYPE: 415,
  RATE_LIMITED: 429,
  INTERNAL_ERROR: 500,
  SERVICE_UNAVAILABLE: 503,
}

export class RequestError extends Error {
  readonly status: number

  constructor(readonly code: RequestErrorCode) {
    super(code)
    this.status = statusByCode[code]
  }
}

export class RateLimitError extends RequestError {
  constructor(readonly retryAfterSeconds: number) {
    super('RATE_LIMITED')
  }
}
