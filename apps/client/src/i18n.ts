import { guestLanguageKey, languageNames } from './config/languages.config.js'
import type { Language, MessageKey } from './shared/models/language.model.js'
import { parseLanguage, translator } from './language.js'

export function setMessage(element: HTMLElement, key?: MessageKey) {
  if (!key) {
    delete element.dataset.i18n
    element.textContent = ''

    return
  }

  element.dataset.i18n = key
  renderMessage(element)
}

function renderMessage(element: HTMLElement) {
  const { i18n, i18nLabel, i18nPlaceholder } = element.dataset
  const key = i18n ?? i18nLabel ?? i18nPlaceholder

  if (!key) {
    return
  }

  const language = document.documentElement.lang
  translator
    .message(key)
    .then((text) => {
      if (language !== document.documentElement.lang || i18n !== element.dataset.i18n) {
        return
      }

      if (i18nLabel) {
        element.setAttribute('aria-label', text)
        element.title = text
      } else if (i18nPlaceholder) {
        element.setAttribute('placeholder', text)
      } else {
        element.textContent = text
      }
    })
    .catch(() => {
      console.warn('Unable to display translation', key)
    })
}

function readGuestLanguage(): Language {
  try {
    return parseLanguage(localStorage.getItem(guestLanguageKey))
  } catch {
    return 'en'
  }
}

export function setupLanguage(picker: HTMLDetailsElement) {
  const trigger = picker.querySelector('summary')
  const name = picker.querySelector<HTMLElement>('.language-name')
  const options = picker.querySelector<HTMLElement>('.language-options')

  if (!trigger || !name || !options) {
    throw new Error('Missing language controls')
  }

  const showSelection = (language: Language) => {
    name.textContent = languageNames[language]
    name.lang = language
    trigger.title = languageNames[language]

    for (const button of options.querySelectorAll('button')) {
      button.setAttribute('aria-pressed', String(button.value === language))
    }

    picker.hidden = false
  }

  async function change(language: Language, save: boolean) {
    const result = await translator.select(language)

    if (!result) {
      return
    }

    if (!result.dictionary) {
      showSelection(parseLanguage(document.documentElement.lang))
      document.documentElement.removeAttribute('data-language-pending')

      return
    }

    showSelection(result.language)
    document.documentElement.lang = result.language

    for (const element of document.querySelectorAll<HTMLElement>(
      '[data-i18n], [data-i18n-label], [data-i18n-placeholder]',
    )) {
      renderMessage(element)
    }

    document.documentElement.removeAttribute('data-language-pending')

    if (!save || picker.hasAttribute('data-account') || language !== result.language) {
      return
    }

    try {
      localStorage.setItem(guestLanguageKey, language)
    } catch {
      console.warn('The browser could not save the guest language.')
    }
  }

  function handleFailure() {
    document.documentElement.removeAttribute('data-language-pending')
    console.warn('Unable to apply language')
  }

  const close = () => {
    picker.open = false
    trigger.focus()
  }

  for (const [code, label] of Object.entries(languageNames)) {
    const button = document.createElement('button')
    button.type = 'button'
    button.value = code
    button.lang = code
    button.textContent = label
    button.addEventListener('click', () => {
      close()
      change(parseLanguage(code), true).catch(handleFailure)
    })
    options.append(button)
  }

  picker.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && picker.open) {
      close()
    }
  })

  const dismiss = (event: Event) => {
    if (picker.open && event.target instanceof Node && !picker.contains(event.target)) {
      picker.open = false
    }
  }

  document.addEventListener('pointerdown', dismiss)
  document.addEventListener('focusin', dismiss)
  change(readGuestLanguage(), false).catch(handleFailure)
}
