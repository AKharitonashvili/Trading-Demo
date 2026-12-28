import { hashPassword } from '../services/password.service.js'
import type { UsersRepository } from '../models/repositories.model.js'
import { validateCredentials } from '../validators/account.validator.js'
import { RequestError, requestErrorCodes } from '../../../core/http/http.errors.js'

export async function registerAccount(users: UsersRepository | undefined, body: unknown) {
  const credentials = validateCredentials(body)

  if (!credentials) {
    throw new RequestError(requestErrorCodes.INVALID_INPUT)
  }

  if (!users) {
    throw new RequestError(requestErrorCodes.SERVICE_UNAVAILABLE)
  }

  const hash = await hashPassword(credentials.password)
  const user = await users.create(credentials.email, hash)

  if (!user) {
    throw new RequestError(requestErrorCodes.EMAIL_IN_USE)
  }
}
