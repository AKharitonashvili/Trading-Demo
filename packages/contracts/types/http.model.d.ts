export type HealthResponse = { status: 'ok' }

export type RequestErrorCode =
  | 'INVALID_JSON'
  | 'INVALID_INPUT'
  | 'INVALID_CREDENTIALS'
  | 'UNAUTHORIZED'
  | 'INVALID_ORIGIN'
  | 'EMAIL_IN_USE'
  | 'PAYLOAD_TOO_LARGE'
  | 'UNSUPPORTED_MEDIA_TYPE'
  | 'RATE_LIMITED'
  | 'INTERNAL_ERROR'
  | 'SERVICE_UNAVAILABLE'

export type ApiErrorCode = RequestErrorCode | 'NOT_FOUND' | 'METHOD_NOT_ALLOWED'
