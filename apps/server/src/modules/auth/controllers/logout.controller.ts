import type { SessionContext } from '../models/session.model.js'
import type { SessionService } from '../models/auth.model.js'
import { RequestError, requestErrorCodes } from '../../../core/http/http.errors.js'

export async function logout(sessions: SessionService | undefined, session: SessionContext) {
  if (!sessions) {
    throw new RequestError(requestErrorCodes.SERVICE_UNAVAILABLE)
  }

  await sessions.revoke(session.tokenDigest)
}
