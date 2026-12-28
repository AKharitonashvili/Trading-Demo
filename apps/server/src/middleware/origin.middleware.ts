import { RequestError, requestErrorCodes } from '../core/http/http.errors.js'

export function requireOrigin(origin: string | undefined, appOrigin: string) {
  if (!origin || origin !== appOrigin) {
    throw new RequestError(requestErrorCodes.INVALID_ORIGIN)
  }
}
