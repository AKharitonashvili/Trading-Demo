import type { ErrorCode } from '../models/api.model.js'

export const errorCodes = {
  NETWORK_ERROR: 'NETWORK_ERROR',
  INVALID_RESPONSE: 'INVALID_RESPONSE',
  REQUEST_FAILED: 'REQUEST_FAILED',
  INVALID_JSON: 'INVALID_JSON',
  INVALID_INPUT: 'INVALID_INPUT',
  EMAIL_IN_USE: 'EMAIL_IN_USE',
  RATE_LIMITED: 'RATE_LIMITED',
  INVALID_CREDENTIALS: 'INVALID_CREDENTIALS',
  UNAUTHORIZED: 'UNAUTHORIZED',
  SERVICE_UNAVAILABLE: 'SERVICE_UNAVAILABLE',
  INVALID_ORIGIN: 'INVALID_ORIGIN',
  PAYLOAD_TOO_LARGE: 'PAYLOAD_TOO_LARGE',
  UNSUPPORTED_MEDIA_TYPE: 'UNSUPPORTED_MEDIA_TYPE',
  NOT_FOUND: 'NOT_FOUND',
  METHOD_NOT_ALLOWED: 'METHOD_NOT_ALLOWED',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
} as const satisfies { [Code in ErrorCode]: Code }

export const messages: Record<ErrorCode, string> = {
  NETWORK_ERROR: 'Could not reach the server. Check your connection and try again.',
  INVALID_RESPONSE: 'The server returned an unexpected response. Please try again.',
  REQUEST_FAILED: 'Could not complete the request. Please try again.',
  INVALID_JSON: 'The request format was invalid.',
  INVALID_INPUT: 'Check your entries and try again.',
  EMAIL_IN_USE: 'An account already uses this email. Try a different address.',
  RATE_LIMITED: 'Too many attempts. Wait a minute and try again.',
  INVALID_CREDENTIALS: 'The email or password is incorrect.',
  UNAUTHORIZED: 'Sign in to continue.',
  SERVICE_UNAVAILABLE: 'The service is unavailable. Please try again later.',
  INVALID_ORIGIN: 'Open the app at its usual address and try again.',
  PAYLOAD_TOO_LARGE: 'The request was too large.',
  UNSUPPORTED_MEDIA_TYPE: 'The request format is unsupported.',
  NOT_FOUND: 'The requested resource was not found.',
  METHOD_NOT_ALLOWED: 'This action is unavailable.',
  INTERNAL_ERROR: 'The server encountered a problem. Please try again.',
}
