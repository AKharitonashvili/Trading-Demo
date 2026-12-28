import type { PublicUser } from '@trading-demo/shared'

export type CredentialRow = PublicUser & { password_hash: string }

export type AccountCredentials = { email: string; password: string }
