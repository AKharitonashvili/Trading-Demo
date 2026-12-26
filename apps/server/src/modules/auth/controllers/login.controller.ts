import type { AuthOptions } from '../models/auth.model.js'
import { RequestError } from '../../../core/http/http.errors.js'
import { validateCredentials } from '../validators/account.validator.js'
import { verifyPassword } from '../services/password.service.js'

export async function loginAccount({ users, sessions }: AuthOptions, body: unknown) {
  const credentials = validateCredentials(body)
  if (!credentials) {
    throw new RequestError('INVALID_CREDENTIALS')
  }
  if (!users || !sessions) {
    throw new RequestError('SERVICE_UNAVAILABLE')
  }
  const account = await users.findCredentialsByEmail(credentials.email)
  const matches = await verifyPassword(credentials.password, account?.passwordHash)
  if (!account || !matches) {
    throw new RequestError('INVALID_CREDENTIALS')
  }
  const { token } = await sessions.issue(account.user.id)
  return { user: account.user, token }
}
