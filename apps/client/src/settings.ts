import type { Preferences } from '@trading-demo/contracts'

import { api } from './api.js'
import { apiRoutes } from './config/api-routes.config.js'
import { languageNames } from './config/languages.config.js'
import { themeOptions } from './config/theme.config.js'

export function isPreferences(value: unknown): value is Preferences {
  return (
    typeof value === 'object' &&
    value !== null &&
    'theme' in value &&
    typeof value.theme === 'string' &&
    Object.hasOwn(themeOptions, value.theme) &&
    'language' in value &&
    typeof value.language === 'string' &&
    Object.hasOwn(languageNames, value.language)
  )
}

export async function loadPreferences() {
  const result = await api.get(apiRoutes.preferences)

  if (result.status === 401) {
    return null
  }

  return result.ok && result.status === 200 && isPreferences(result.data) ? result.data : undefined
}

export function createPreferenceWriter(
  onFailure: () => void,
  onSaved: () => void,
  onExpired: () => void,
) {
  let pending: Partial<Preferences> = {}
  let writing = false

  async function flush() {
    if (writing) {
      return
    }

    writing = true

    try {
      while (Object.keys(pending).length) {
        const patch = pending
        pending = {}
        const result = await api.patch(apiRoutes.preferences, patch).catch(() => undefined)

        if (result?.status === 401) {
          onExpired()

          return
        }

        if (
          !result?.ok ||
          result.status !== 200 ||
          !isPreferences(result.data) ||
          (patch.theme && result.data.theme !== patch.theme) ||
          (patch.language && result.data.language !== patch.language)
        ) {
          pending = { ...patch, ...pending }
          onFailure()

          return
        }
      }

      onSaved()
    } finally {
      writing = false
    }
  }

  return (patch: Partial<Preferences>) => {
    pending = { ...pending, ...patch }

    return flush()
  }
}
