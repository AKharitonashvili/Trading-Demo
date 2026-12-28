import type { createPreferencesRepository } from '../repositories/preferences.repository.js'
import type { SessionService } from '../../auth/models/auth.model.js'

export type PreferencesOptions = {
  sessions: SessionService | undefined
  preferences: ReturnType<typeof createPreferencesRepository> | undefined
}
