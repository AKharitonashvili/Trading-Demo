import type { Preferences } from '@trading-demo/contracts'

export const themes = ['system', 'light', 'dark'] as const satisfies readonly Preferences['theme'][]
export const languages = ['en', 'ka', 'ru'] as const satisfies readonly Preferences['language'][]

export const defaultPreferences = {
  theme: 'system',
  language: 'en',
} as const satisfies Preferences
