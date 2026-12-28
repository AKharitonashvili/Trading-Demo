import type { PublicUser } from '@trading-demo/shared'

export const previewHost = '127.0.0.1'
export const previewPort = 4174
export const previewAccount = {
  id: 'preview',
  email: 'preview@example.com',
} as const satisfies PublicUser
