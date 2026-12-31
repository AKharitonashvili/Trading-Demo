import type { Preferences } from '@trading-demo/contracts'
import { readFile } from 'node:fs/promises'
import { createServer, type IncomingMessage } from 'node:http'

import { apiRoutes } from '../src/config/api-routes.config.js'
import { isPreferences } from '../src/settings.js'
import { previewAssets } from './config/preview-assets.config.js'
import { previewAccount, previewPatchLimit, previewPreferences } from './config/preview.config.js'

async function readPatch(request: IncomingMessage) {
  let body = ''
  request.setEncoding('utf8')

  for await (const chunk of request) {
    if (typeof chunk !== 'string' || body.length + chunk.length > previewPatchLimit) {
      throw new Error('Invalid preview body')
    }

    body += chunk
  }

  const patch: unknown = JSON.parse(body)

  if (
    !patch ||
    typeof patch !== 'object' ||
    Array.isArray(patch) ||
    !Object.keys(patch).length ||
    Object.keys(patch).some((key) => !Object.hasOwn(previewPreferences, key))
  ) {
    throw new Error('Invalid preview settings')
  }

  return patch
}

export function createPreviewServer() {
  let preferences: Preferences = previewPreferences

  return createServer((request, response) => {
    if (request.url === apiRoutes.preferences) {
      response.setHeader('Content-Type', 'application/json')
      response.setHeader('Cache-Control', 'no-store')

      if (request.method === 'GET') {
        response.end(JSON.stringify(preferences))
      } else if (request.method === 'PATCH') {
        readPatch(request)
          .then((patch) => {
            const next = { ...preferences, ...patch }

            if (!isPreferences(next)) {
              response.writeHead(400).end()

              return
            }

            preferences = next
            response.end(JSON.stringify(preferences))
          })
          .catch(() => {
            response.writeHead(400).end()
          })
      } else {
        response.writeHead(405).end()
      }

      return
    }

    if (request.url === apiRoutes.auth.me && request.method === 'GET') {
      response.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
      response.end(JSON.stringify(previewAccount))

      return
    }

    if (request.url === apiRoutes.auth.logout && request.method === 'POST') {
      preferences = previewPreferences
      response.writeHead(204, { 'Cache-Control': 'no-store' }).end()

      return
    }

    const asset = previewAssets.get(request.url ?? '')

    if (!asset || request.method !== 'GET') {
      response.writeHead(404).end()

      return
    }

    const [file, type, status = 200] = asset
    readFile(new URL('../../' + file, import.meta.url)).then(
      (content) => {
        response.writeHead(status, {
          'Content-Type': type + '; charset=utf-8',
          'Cache-Control': 'no-store',
        })
        response.end(content)
      },
      () => {
        response.writeHead(500).end('Missing preview file. Run npm run build.')
      },
    )
  })
}
