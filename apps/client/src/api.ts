import type { ApiMethod, ApiResult, ErrorCode } from './shared/models/api.model.js'

const messages: Record<ErrorCode, string> = {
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

function failure(status: number, code: ErrorCode): ApiResult {
  return { ok: false, status, code, message: messages[code] }
}

function isServerCode(code: unknown): code is ErrorCode {
  return typeof code === 'string' && Object.hasOwn(messages, code)
}

async function readResponse(response: Response): Promise<ApiResult> {
  const { status } = response

  if (status === 204) {
    return { ok: true, status, data: null }
  }

  const text = await response.text()

  if (status === 201 && text === '') {
    return { ok: true, status, data: null }
  }

  const type = response.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase()

  if (type !== 'application/json') {
    return failure(status, 'INVALID_RESPONSE')
  }

  const data: unknown = JSON.parse(text)

  if (!data || typeof data !== 'object') {
    return failure(status, 'INVALID_RESPONSE')
  }

  if (response.ok) {
    return { ok: true, status, data }
  }

  if ('error' in data && data.error && typeof data.error === 'object' && 'code' in data.error) {
    const code = data.error.code

    if (isServerCode(code)) {
      return failure(status, code)
    }

    if (typeof code === 'string') {
      return failure(status, 'REQUEST_FAILED')
    }
  }

  return failure(status, 'INVALID_RESPONSE')
}

async function request(path: string, method: ApiMethod, body?: object): Promise<ApiResult> {
  if (
    !path.startsWith('/api/') ||
    !new URL(path, 'https://local.invalid').pathname.startsWith('/api/')
  ) {
    return failure(0, 'REQUEST_FAILED')
  }

  const headers: Record<string, string> = { Accept: 'application/json' }
  const options: RequestInit = {
    method,
    credentials: 'same-origin',
    mode: 'same-origin',
    redirect: 'error',
    headers,
  }

  if (method !== 'GET') {
    headers['Content-Type'] = 'application/json'

    try {
      options.body = JSON.stringify(body)
    } catch {
      return failure(0, 'INVALID_INPUT')
    }
  }

  let response: Response

  try {
    response = await fetch(path, options)
  } catch {
    return failure(0, 'NETWORK_ERROR')
  }

  try {
    return await readResponse(response)
  } catch {
    return failure(response.status, 'INVALID_RESPONSE')
  }
}

export const api = {
  get: (path: string) => request(path, 'GET'),
  post: (path: string, body: object = {}) => request(path, 'POST', body),
  patch: (path: string, body: object) => request(path, 'PATCH', body),
}
