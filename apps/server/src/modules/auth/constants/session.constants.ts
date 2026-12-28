import type { SessionActivity } from '../models/session.model.js'

export const sessionActivity = {
  passive: 'passive',
  user: 'user',
} as const satisfies { [Activity in SessionActivity]: Activity }
