import type { Language, LanguageLoaders } from '../shared/models/language.model.js'

export const guestLanguageKey = 'trading-demo.guest.language'
export const languageNames = { en: 'English', ka: 'ქართული', ru: 'Русский' } satisfies Record<
  Language,
  string
>

export const languageTimeoutMs = 4000

export const languageLoaders = {
  en: () => import('../locales/en.json', { with: { type: 'json' } }),
  ka: () => import('../locales/ka.json', { with: { type: 'json' } }),
  ru: () => import('../locales/ru.json', { with: { type: 'json' } }),
} satisfies LanguageLoaders
