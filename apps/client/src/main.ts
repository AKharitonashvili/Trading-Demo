import { setupLanguage } from './i18n.js'
import { colorScheme, parseTheme } from './theme.js'
import { guestThemeKey, themeOptions } from './config/theme.config.js'

function readGuestTheme() {
  try {
    return parseTheme(localStorage.getItem(guestThemeKey))
  } catch {
    return parseTheme(null)
  }
}

function setupTheme(picker: HTMLElement) {
  const initial = readGuestTheme()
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

    if (picker.hasAttribute('data-account')) {
      return
    }

    try {
      localStorage.setItem(guestThemeKey, theme)
    } catch {
      console.warn('The browser could not save the guest theme.')
    }
  })
}

const themePicker = document.querySelector<HTMLElement>('.theme-picker')

if (themePicker) {
  setupTheme(themePicker)
}

const languagePicker = document.querySelector<HTMLDetailsElement>('.language-picker')

if (languagePicker) {
  setupLanguage(languagePicker)
}
