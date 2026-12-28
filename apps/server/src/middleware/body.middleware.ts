import type { IncomingMessage } from 'node:http'

import { requireOrigin } from './origin.middleware.js'
import { RequestError, requestErrorCodes } from '../core/http/http.errors.js'

export const maxBodyBytes = 16 * 1024
const jsonType = /^application\/json(?:\s*;\s*charset\s*=\s*(?:utf-8|"utf-8"))?$/i

export async function readWriteBody(request: IncomingMessage, appOrigin: string): Promise<unknown> {
  requireOrigin(request.headers.origin, appOrigin)
  const type = request.headers['content-type'] ?? ''
  const encoding = request.headers['content-encoding'] ?? 'identity'

  if (
    request.headersDistinct['content-type']?.length !== 1 ||
    !jsonType.test(type.trim()) ||
    encoding.toLowerCase() !== 'identity'
  ) {
    throw new RequestError(requestErrorCodes.UNSUPPORTED_MEDIA_TYPE)
  }

  if (Number(request.headers['content-length']) > maxBodyBytes) {
    throw new RequestError(requestErrorCodes.PAYLOAD_TOO_LARGE)
  }

  const chunks: Buffer[] = []
  let size = 0

  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    if (!Buffer.isBuffer(chunk)) {
      throw new RequestError(requestErrorCodes.INVALID_JSON)
    }

    size += chunk.length

    if (size > maxBodyBytes) {
      throw new RequestError(requestErrorCodes.PAYLOAD_TOO_LARGE)
    }

    chunks.push(chunk)
  }

  try {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks, size))

    return JSON.parse(text) as unknown
  } catch {
    throw new RequestError(requestErrorCodes.INVALID_JSON)
  }
}
