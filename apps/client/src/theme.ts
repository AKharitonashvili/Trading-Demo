import type { Preferences } from '@trading-demo/contracts'

export function parseTheme(value: string | null): Preferences['theme'] {
  return value === 'dark' || value === 'light' ? value : 'system'
}

export function colorScheme(theme: Preferences['theme']) {
  return theme === 'system' ? '' : theme
}
