import type { IncomingMessage } from 'node:http'

import type { SessionService } from '../modules/auth/models/auth.model.js'
import { RequestError, requestErrorCodes } from '../core/http/http.errors.js'

const prefix = 'session='

export function sessionCookie(token: string, secure: boolean) {
  return prefix + token + '; Path=/; HttpOnly; SameSite=Lax' + (secure ? '; Secure' : '')
}

export function expiredSessionCookie(secure: boolean) {
  return sessionCookie('', secure) + '; Max-Age=0'
}

export async function resolveSession(
  request: IncomingMessage,
  sessions: SessionService | undefined,
) {
  const cookies = request.headers.cookie
    ?.split(';')
    .map((part) => part.trim())
    .filter((part) => part.startsWith(prefix))

  if (cookies?.length !== 1 || !cookies[0]) {
    return null
  }

  if (!sessions) {
    throw new RequestError(requestErrorCodes.SERVICE_UNAVAILABLE)
  }

  return sessions.resolve(cookies[0].slice(prefix.length))
}

export async function requireSession(
  request: IncomingMessage,
  sessions: SessionService | undefined,
) {
  const session = await resolveSession(request, sessions)

  if (!session) {
    throw new RequestError(requestErrorCodes.UNAUTHORIZED)
  }

  return session
}
