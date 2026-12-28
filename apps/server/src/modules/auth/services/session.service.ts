import { createHash, randomBytes } from 'node:crypto'

import { sessionActivity } from '../constants/session.constants.js'
import type { SessionsRepository } from '../models/repositories.model.js'
import type { IssuedSession, SessionActivity } from '../models/session.model.js'

const tokenBytes = 32
const minuteMs = 60_000
const idleTimeoutMs = 60 * minuteMs
const refreshIntervalMs = 5 * minuteMs

function digest(token: string) {
  return createHash('sha256').update(token).digest()
}

export function createSessionService(sessions: SessionsRepository, now = Date.now) {
  async function issue(userId: string): Promise<IssuedSession> {
    const token = randomBytes(tokenBytes).toString('hex')
    const createdAt = new Date(now())
    const expiresAt = new Date(createdAt.getTime() + idleTimeoutMs)
    await sessions.create(userId, digest(token), createdAt, expiresAt)

    return { token, expiresAt }
  }

  async function resolve(token: unknown, activity: SessionActivity = sessionActivity.passive) {
    if (
      typeof token !== 'string' ||
      token.length !== tokenBytes * 2 ||
      !/^[a-f0-9]+$/.test(token)
    ) {
      return null
    }

    const timestamp = now()
    const refresh =
      activity === sessionActivity.user
        ? {
            expiresAt: new Date(timestamp + idleTimeoutMs),
            refreshBefore: new Date(timestamp + idleTimeoutMs - refreshIntervalMs),
          }
        : undefined
    const session = await sessions.findActive(digest(token), new Date(timestamp), refresh)

    if (!session || session.expiresAt.getTime() <= now()) {
      return null
    }

    return session
  }

  return { issue, resolve, revoke: sessions.revoke }
}
