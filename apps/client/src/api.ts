import { errorCodes } from './shared/constants/api-errors.constants.js'
import { translator } from './language.js'
import type { ApiMethod, ApiResult, ErrorCode } from './shared/models/api.model.js'

async function failure(status: number, code: ErrorCode): Promise<ApiResult> {
  return { ok: false, status, code, message: await translator.message(code) }
}

function isServerCode(code: unknown): code is ErrorCode {
  return typeof code === 'string' && Object.hasOwn(errorCodes, code)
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
    return failure(status, errorCodes.INVALID_RESPONSE)
  }

  const data: unknown = JSON.parse(text)

  if (!data || typeof data !== 'object') {
    return failure(status, errorCodes.INVALID_RESPONSE)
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
      return failure(status, errorCodes.REQUEST_FAILED)
    }
  }

  return failure(status, errorCodes.INVALID_RESPONSE)
}

async function request(path: string, method: ApiMethod, body?: object): Promise<ApiResult> {
  if (
    !path.startsWith('/api/') ||
    !new URL(path, 'https://local.invalid').pathname.startsWith('/api/')
  ) {
    return failure(0, errorCodes.REQUEST_FAILED)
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
      return failure(0, errorCodes.INVALID_INPUT)
    }
  }

  let response: Response

  try {
    response = await fetch(path, options)
  } catch {
    return failure(0, errorCodes.NETWORK_ERROR)
  }

  try {
    return await readResponse(response)
  } catch {
    return failure(response.status, errorCodes.INVALID_RESPONSE)
  }
}

export const api = {
  get: (path: string) => request(path, 'GET'),
  post: (path: string, body: object = {}) => request(path, 'POST', body),
  patch: (path: string, body: object) => request(path, 'PATCH', body),
}
