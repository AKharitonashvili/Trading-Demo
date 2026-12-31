import type { Preferences, PublicUser } from '@trading-demo/contracts'

export const previewHost = '127.0.0.1'
export const previewPort = 4174
export const previewPreferences: Preferences = { theme: 'system', language: 'en' }
export const previewPatchLimit = 1024
export const previewAccount = {
  id: 'preview',
  email: 'preview@example.com',
} as const satisfies PublicUser
