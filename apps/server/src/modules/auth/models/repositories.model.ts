import type { createSessionsRepository } from '../sessions.repository.js'
import type { createUsersRepository } from '../users.repository.js'

export type SessionsRepository = ReturnType<typeof createSessionsRepository>
export type UsersRepository = ReturnType<typeof createUsersRepository>
