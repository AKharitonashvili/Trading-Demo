import type { Preferences } from '@trading-demo/contracts'
import { escapeIdentifier, type Pool } from 'pg'

import { defaultPreferences } from '../constants/preferences.constants.js'

export function createPreferencesRepository(pool: Pool, schema = 'public') {
  const preferences = escapeIdentifier(schema) + '.preferences'

  async function get(userId: string): Promise<Preferences> {
    const result = await pool.query<Preferences>(
      `SELECT theme, language FROM ${preferences} WHERE user_id = $1`,
      [userId],
    )

    return result.rows[0] ?? { ...defaultPreferences }
  }

  async function update(userId: string, changes: Partial<Preferences>): Promise<Preferences> {
    const result = await pool.query<Preferences>(
      `INSERT INTO ${preferences} AS current_settings (user_id, theme, language)
       VALUES ($1, COALESCE($2, $4), COALESCE($3, $5))
       ON CONFLICT (user_id) DO UPDATE SET
         theme = COALESCE($2, current_settings.theme),
         language = COALESCE($3, current_settings.language),
         updated_at = now()
       RETURNING theme, language`,
      [
        userId,
        changes.theme,
        changes.language,
        defaultPreferences.theme,
        defaultPreferences.language,
      ],
    )
    const saved = result.rows[0]

    if (!saved) {
      throw new Error('Preference update returned no row.')
    }

    return saved
  }

  return { get, update }
}
