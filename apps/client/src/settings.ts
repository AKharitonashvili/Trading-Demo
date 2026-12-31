import type { Preferences } from '@trading-demo/contracts'

import { api } from './api.js'
import { apiRoutes } from './config/api-routes.config.js'
import { parseLanguage } from './language.js'
import { parseTheme } from './theme.js'
import { guestLanguageKey, languageNames } from './config/languages.config.js'
import { guestThemeKey, themeOptions } from './config/theme.config.js'
import type { SettingsAccess, SettingsEvents } from './shared/models/settings.model.js'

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

function defaultPreferences(): Preferences {
  return { theme: 'system', language: 'en' }
}

function readGuestSettings(): Preferences {
  try {
    return {
      theme: parseTheme(localStorage.getItem(guestThemeKey)),
      language: parseLanguage(localStorage.getItem(guestLanguageKey)),
    }
  } catch {
    return defaultPreferences()
  }
}

function guestSettings(events: SettingsEvents) {
  function save({ theme, language }: Partial<Preferences>) {
    try {
      if (theme) {
        localStorage.setItem(guestThemeKey, theme)
      }

      if (language) {
        localStorage.setItem(guestLanguageKey, language)
      }
    } catch {
      events.onSaveFailed()

      return Promise.resolve()
    }

    events.onSaved()

    return Promise.resolve()
  }

  return { initial: readGuestSettings(), save }
}

export async function openSettings(access: SettingsAccess, events: SettingsEvents) {
  if (access === 'guest') {
    return guestSettings(events)
  }

  const result = await api.get(apiRoutes.preferences)

  if (result.status === 401) {
    if (access === 'optional') {
      return guestSettings(events)
    }

    events.onExpired()

    return
  }

  if (!result.ok || result.status !== 200 || !isPreferences(result.data)) {
    events.onLoadFailed()

    return {
      initial: defaultPreferences(),
      save() {
        events.onLoadFailed()

        return Promise.resolve()
      },
    }
  }

  return { initial: result.data, save: createPreferenceWriter(events) }
}

function createPreferenceWriter(events: SettingsEvents) {
  let expired = false
  let pending: Partial<Preferences> = {}
  let writing = false

  async function flush() {
    if (writing || expired || !Object.keys(pending).length) {
      return
    }

    writing = true

    try {
      while (Object.keys(pending).length) {
        const patch = pending
        pending = {}
        const result = await api.patch(apiRoutes.preferences, patch).catch(() => undefined)

        if (result?.status === 401) {
          expired = true
          pending = {}
          events.onExpired()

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
          events.onSaveFailed(flush)

          return
        }
      }

      events.onSaved()
    } finally {
      writing = false
    }
  }

  return (patch: Partial<Preferences>) => {
    if (expired) {
      return Promise.resolve()
    }

    pending = { ...pending, ...patch }

    return flush()
  }
}
