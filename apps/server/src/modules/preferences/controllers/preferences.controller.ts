import type { IncomingMessage } from 'node:http'

import { isPreferencesPatch } from '../validators/preferences.validator.js'
import type { PreferencesOptions } from '../models/preferences.model.js'
import { requireSession } from '../../../middleware/session.middleware.js'
import { sessionActivity } from '../../auth/constants/session.constants.js'
import { RequestError, requestErrorCodes } from '../../../core/http/http.errors.js'

export async function getPreferences(
  request: IncomingMessage,
  { sessions, preferences }: PreferencesOptions,
) {
  const session = await requireSession(request, sessions)

  if (!preferences) {
    throw new RequestError(requestErrorCodes.SERVICE_UNAVAILABLE)
  }

  return preferences.get(session.userId)
}

export async function patchPreferences(
  request: IncomingMessage,
  { sessions, preferences }: PreferencesOptions,
  body: unknown,
) {
  const valid = isPreferencesPatch(body)
  const session = await requireSession(
    request,
    sessions,
    valid ? sessionActivity.user : sessionActivity.passive,
  )

  if (!valid) {
    throw new RequestError(requestErrorCodes.INVALID_INPUT)
  }

  if (!preferences) {
    throw new RequestError(requestErrorCodes.SERVICE_UNAVAILABLE)
  }

  return preferences.update(session.userId, body)
}
