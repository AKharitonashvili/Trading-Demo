import type { Preferences } from '@trading-demo/shared'

export const defaultPreferences = {
  theme: 'system',
  language: 'en',
} as const satisfies Preferences
