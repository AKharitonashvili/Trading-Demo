export type SessionRow = { user_id: string; expires_at: Date }

export type SessionRefresh = { expiresAt: Date; refreshBefore: Date }

export type SessionActivity = 'passive' | 'user'

export type SessionContext = { userId: string; tokenDigest: Buffer; expiresAt: Date }

export type IssuedSession = { token: string; expiresAt: Date }
