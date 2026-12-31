import type { Preferences } from '@trading-demo/contracts'

import { guestLanguageKey } from './config/languages.config.js'
import { parseLanguage } from './language.js'
import { colorScheme, parseTheme } from './theme.js'
import { createPreferenceWriter, loadPreferences } from './settings.js'
import { guestThemeKey, themeOptions } from './config/theme.config.js'
import { setMessage, setupLanguage } from './i18n.js'

function readGuestSettings(): Preferences {
  try {
    return {
      theme: parseTheme(localStorage.getItem(guestThemeKey)),
      language: parseLanguage(localStorage.getItem(guestLanguageKey)),
    }
  } catch {
    return { theme: 'system', language: 'en' }
  }
}

function setupTheme(
  picker: HTMLElement,
  initial: Preferences['theme'],
  onChange: (theme: Preferences['theme']) => void,
) {
  document.documentElement.style.colorScheme = colorScheme(initial)

  for (const [value, option] of Object.entries(themeOptions)) {
    const label = document.createElement('label')
    const input = document.createElement('input')
    input.type = 'radio'
    input.name = 'theme'
    input.value = value
    input.checked = value === initial
    input.dataset.i18nLabel = value
    input.setAttribute('aria-label', value)

    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    svg.setAttribute('viewBox', '0 0 24 24')
    svg.setAttribute('aria-hidden', 'true')
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
    path.setAttribute('d', option.path)
    svg.append(path)
    label.append(input, svg)
    picker.append(label)
  }

  picker.hidden = false
  picker.addEventListener('change', (event) => {
    if (!(event.target instanceof HTMLInputElement)) {
      return
    }

    const theme = parseTheme(event.target.value)
    document.documentElement.style.colorScheme = colorScheme(theme)

    onChange(theme)
  })
}

function setupControls(initial: Preferences, save: (patch: Partial<Preferences>) => void) {
  const themePicker = document.querySelector<HTMLElement>('.theme-picker')
  const languagePicker = document.querySelector<HTMLDetailsElement>('.language-picker')

  if (!themePicker || !languagePicker) {
    throw new Error('Missing settings controls')
  }

  setupTheme(themePicker, initial.theme, (theme) => {
    save({ theme })
  })
  setupLanguage(languagePicker, initial.language, (language) => {
    save({ language })
  })
}

async function setupSettings() {
  const feedback = document.querySelector<HTMLElement>('#settings-error')
  const retry = document.querySelector<HTMLButtonElement>('#retry-settings')

  if (!feedback || !retry) {
    throw new Error('Missing settings feedback')
  }

  const clear = () => {
    setMessage(feedback)
    retry.hidden = true
  }

  const failed = () => {
    setMessage(feedback, 'saveSettingsFailed')
    retry.hidden = false
  }

  const expired = () => {
    window.location.replace('/login')
  }
  const account = document.querySelector('[data-account]')
  const accountSettings = document.querySelector('[data-settings="account"]')
  const preferences = account || accountSettings ? await loadPreferences() : null

  if (preferences === null) {
    if (account) {
      expired()

      return
    }

    setupControls(readGuestSettings(), ({ theme, language }) => {
      try {
        if (theme) {
          localStorage.setItem(guestThemeKey, theme)
        }

        if (language) {
          localStorage.setItem(guestLanguageKey, language)
        }

        clear()
      } catch {
        setMessage(feedback, 'saveSettingsFailed')
      }
    })

    return
  }

  if (!preferences) {
    setupControls({ theme: 'system', language: 'en' }, () => {
      setMessage(feedback, 'loadSettingsFailed')
    })
    setMessage(feedback, 'loadSettingsFailed')
    retry.hidden = false
    retry.addEventListener('click', () => {
      window.location.reload()
    })

    return
  }

  const write = createPreferenceWriter(failed, clear, expired)
  const save = (patch: Partial<Preferences>) => {
    write(patch).catch(failed)
  }
  retry.addEventListener('click', () => {
    save({})
  })
  setupControls(preferences, save)
}

setupSettings().catch(() => {
  document.documentElement.removeAttribute('data-language-pending')
  console.warn('Could not initialize settings')
})
