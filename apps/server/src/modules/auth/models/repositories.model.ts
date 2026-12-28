import type { createSessionsRepository } from '../repositories/sessions.repository.js'
import type { createUsersRepository } from '../repositories/users.repository.js'

export type SessionsRepository = ReturnType<typeof createSessionsRepository>

export type UsersRepository = ReturnType<typeof createUsersRepository>
