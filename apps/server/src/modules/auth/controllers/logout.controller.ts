import { RequestError } from '../../../core/http/http.errors.js'
import type { SessionContext } from '../models/session.model.js'
import type { SessionService } from '../models/auth.model.js'

export async function logout(sessions: SessionService | undefined, session: SessionContext) {
  if (!sessions) {
    throw new RequestError('SERVICE_UNAVAILABLE')
  }
  await sessions.revoke(session.tokenDigest)
}
