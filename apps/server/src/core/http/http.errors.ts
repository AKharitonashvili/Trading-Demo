import type { ApiErrorCode, RequestErrorCode } from '@trading-demo/contracts'

export const routeErrorCodes = {
  NOT_FOUND: 'NOT_FOUND',
  METHOD_NOT_ALLOWED: 'METHOD_NOT_ALLOWED',
} as const satisfies { [Code in Exclude<ApiErrorCode, RequestErrorCode>]: Code }

export const requestErrorCodes = {
  INVALID_JSON: 'INVALID_JSON',
  INVALID_INPUT: 'INVALID_INPUT',
  INVALID_CREDENTIALS: 'INVALID_CREDENTIALS',
  UNAUTHORIZED: 'UNAUTHORIZED',
  INVALID_ORIGIN: 'INVALID_ORIGIN',
  EMAIL_IN_USE: 'EMAIL_IN_USE',
  PAYLOAD_TOO_LARGE: 'PAYLOAD_TOO_LARGE',
  UNSUPPORTED_MEDIA_TYPE: 'UNSUPPORTED_MEDIA_TYPE',
  RATE_LIMITED: 'RATE_LIMITED',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
  SERVICE_UNAVAILABLE: 'SERVICE_UNAVAILABLE',
} as const satisfies { [Code in RequestErrorCode]: Code }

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
    super(requestErrorCodes.RATE_LIMITED)
  }
}
