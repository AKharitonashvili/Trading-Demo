import { hashPassword } from '../services/password.service.js'
import { RequestError } from '../../../core/http/http.errors.js'
import type { UsersRepository } from '../models/repositories.model.js'
import { validateCredentials } from '../validators/account.validator.js'

export async function registerAccount(users: UsersRepository | undefined, body: unknown) {
  const credentials = validateCredentials(body)
  if (!credentials) {
    throw new RequestError('INVALID_INPUT')
  }
  if (!users) {
    throw new RequestError('SERVICE_UNAVAILABLE')
  }
  const hash = await hashPassword(credentials.password)
  const user = await users.create(credentials.email, hash)
  if (!user) {
    throw new RequestError('EMAIL_IN_USE')
  }
}
