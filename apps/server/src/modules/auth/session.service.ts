import { createHash, randomBytes } from 'node:crypto'

import type { SessionsRepository } from './sessions.repository.js'

const tokenBytes = 32
const lifetimeMs = 60 * 60 * 1000

function digest(token: string) {
  return createHash('sha256').update(token).digest()
}

export function createSessionService(sessions: SessionsRepository, now = Date.now) {
  async function issue(userId: string) {
    const token = randomBytes(tokenBytes).toString('hex')
    const createdAt = new Date(now())
    const expiresAt = new Date(createdAt.getTime() + lifetimeMs)
    await sessions.create(userId, digest(token), createdAt, expiresAt)
    return { token, expiresAt }
  }

  async function resolve(token: unknown) {
    if (
      typeof token !== 'string' ||
      token.length !== tokenBytes * 2 ||
      !/^[a-f0-9]+$/.test(token)
    ) {
      return null
    }
    const session = await sessions.findActive(digest(token), new Date(now()))
    if (!session || session.expiresAt.getTime() <= now()) {
      return null
    }
    return session
  }

  return { issue, resolve, revoke: sessions.revoke }
}
