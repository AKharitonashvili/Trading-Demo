import type { ApiErrorCode } from '@trading-demo/contracts'

export type ApiMethod = 'GET' | 'POST' | 'PATCH'

export type ErrorCode = ApiErrorCode | 'NETWORK_ERROR' | 'INVALID_RESPONSE' | 'REQUEST_FAILED'

export type ApiResult =
  | { ok: true; status: number; data: unknown }
  | { ok: false; status: number; code: ErrorCode; message: string }
