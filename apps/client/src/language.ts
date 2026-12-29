import type { Language, LanguageLoaders } from './shared/models/language.model.js'
import { languageLoaders, languageTimeoutMs } from './config/languages.config.js'

export function parseLanguage(value: string | null): Language {
  return value === 'ka' || value === 'ru' ? value : 'en'
}

function lookup(dictionary: Readonly<Record<string, string>> | undefined, key: string) {
  if (dictionary && Object.hasOwn(dictionary, key)) {
    return dictionary[key]
  }

  return undefined
}

export function createTranslator(loaders: LanguageLoaders = languageLoaders) {
  let revision = 0

  async function load(language: Language) {
    let timer: ReturnType<typeof setTimeout> | undefined

    try {
      const timeout = new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(new Error('Translation timeout'))
        }, languageTimeoutMs)
      })
      const module = await Promise.race([loaders[language](), timeout])

      return module.default
    } catch {
      console.warn('Could not load translations for', language)

      return undefined
    } finally {
      clearTimeout(timer)
    }
  }

  async function resolve(language: Language) {
    const dictionary = await load(language)

    if (!dictionary && language !== 'en') {
      return { language: 'en' as const, dictionary: await load('en') }
    }

    return { language, dictionary }
  }

  let active: ReturnType<typeof resolve> | undefined

  async function select(language: Language) {
    const request = ++revision
    const pending = resolve(language)
    active ??= pending
    const result = await pending

    if (request !== revision) {
      return undefined
    }

    if (result.dictionary) {
      active = pending
    }

    return result
  }

  async function message(key: string) {
    active ??= resolve('en')
    const { dictionary, language } = await active
    const text = lookup(dictionary, key)

    if (text) {
      return text
    }

    const fallback = language === 'en' ? undefined : await load('en')

    return lookup(fallback, key) ?? 'Unable to load this message. Please reload the page.'
  }

  return { select, message }
}

export const translator = createTranslator()
