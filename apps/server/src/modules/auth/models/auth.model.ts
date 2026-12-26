import type { createSessionService } from '../services/session.service.js'
import type { UsersRepository } from './repositories.model.js'

export type SessionService = ReturnType<typeof createSessionService>

export type AuthOptions = {
  users: UsersRepository | undefined
  sessions: SessionService | undefined
  behindRender: boolean
  secureCookie: boolean
}
