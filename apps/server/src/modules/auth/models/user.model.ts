import type { PublicUser } from '@trading-demo/contracts'

export type CredentialRow = PublicUser & { password_hash: string }

export type AccountCredentials = { email: string; password: string }
