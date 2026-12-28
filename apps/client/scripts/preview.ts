import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'

import { apiRoutes } from '../src/config/api-routes.config.js'
import { previewAccount } from './config/preview.config.js'
import { previewAssets } from './config/preview-assets.config.js'

export function createPreviewServer() {
  return createServer((request, response) => {
    if (request.url === apiRoutes.auth.me && request.method === 'GET') {
      response.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
      response.end(JSON.stringify(previewAccount))

      return
    }

    if (request.url === apiRoutes.auth.logout && request.method === 'POST') {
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
