import type { Handler } from '../shared/models/router.model.js'
import { resolveSession } from './session.middleware.js'
import type { SessionService } from '../modules/auth/models/auth.model.js'

export function authorizePage(
  sessions: SessionService | undefined,
  guest: Handler,
  signedIn: Handler,
): Handler {
  return async (request, response) => {
    const session = await resolveSession(request, sessions)
    const handler = session ? signedIn : guest

    return handler(request, response)
  }
}
