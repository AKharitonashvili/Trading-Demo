const statusByCode = {
  INVALID_JSON: 400,
  INVALID_ORIGIN: 403,
  PAYLOAD_TOO_LARGE: 413,
  UNSUPPORTED_MEDIA_TYPE: 415,
  RATE_LIMITED: 429,
  INTERNAL_ERROR: 500,
}

export class RequestError extends Error {
  readonly status: number

  constructor(readonly code: keyof typeof statusByCode) {
    super(code)
    this.status = statusByCode[code]
  }
}

export class RateLimitError extends RequestError {
  constructor(readonly retryAfterSeconds: number) {
    super('RATE_LIMITED')
  }
}
