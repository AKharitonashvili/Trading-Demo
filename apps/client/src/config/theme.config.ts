import type { Preferences } from '@trading-demo/shared'

export const guestThemeKey = 'trading-demo.guest.theme'
export const themeOptions = {
  system: {
    label: 'System',
    path: 'M4 4h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM12 17v4m-4 0h8',
  },
  light: {
    label: 'Light',
    path: 'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0ZM12 1v2m0 18v2M1 12h2m18 0h2M4.2 4.2l1.5 1.5m12.6 12.6 1.5 1.5M4.2 19.8l1.5-1.5M18.3 5.7l1.5-1.5',
  },
  dark: {
    label: 'Dark',
    path: 'M21 14A9.5 9.5 0 0 1 10 3a9.2 9.2 0 1 0 11 11Z',
  },
} satisfies Record<Preferences['theme'], { label: string; path: string }>
