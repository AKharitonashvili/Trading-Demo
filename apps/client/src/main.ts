import type { Preferences } from '@trading-demo/contracts'

import { openSettings } from './settings.js'
import { themeOptions } from './config/theme.config.js'
import { colorScheme, parseTheme } from './theme.js'
import { setMessage, setupLanguage } from './i18n.js'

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

  const account = document.querySelector('[data-account]')
  const accountSettings = document.querySelector('[data-settings="account"]')
  const access = account ? 'required' : accountSettings ? 'optional' : 'guest'

  const showUnexpectedFailure = () => {
    setMessage(feedback, 'saveSettingsFailed')
  }

  const settings = await openSettings(access, {
    onExpired() {
      window.location.replace('/login')
    },
    onLoadFailed() {
      setMessage(feedback, 'loadSettingsFailed')
      retry.hidden = false
      retry.onclick = () => {
        window.location.reload()
      }
    },
    onSaveFailed(retrySave) {
      setMessage(feedback, 'saveSettingsFailed')
      retry.hidden = !retrySave
      retry.onclick = retrySave
        ? () => {
            retrySave().catch(showUnexpectedFailure)
          }
        : null
    },
    onSaved() {
      setMessage(feedback)
      retry.hidden = true
      retry.onclick = null
    },
  })

  if (settings) {
    setupControls(settings.initial, (patch) => {
      settings.save(patch).catch(showUnexpectedFailure)
    })
  }
}

setupSettings().catch(() => {
  document.documentElement.removeAttribute('data-language-pending')
  console.warn('Could not initialize settings')
})
