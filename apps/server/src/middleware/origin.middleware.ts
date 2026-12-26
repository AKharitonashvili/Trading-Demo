import { RequestError } from '../core/http/http.errors.js'

export function requireOrigin(origin: string | undefined, appOrigin: string) {
  if (!origin || origin !== appOrigin) {
    throw new RequestError('INVALID_ORIGIN')
  }
}
