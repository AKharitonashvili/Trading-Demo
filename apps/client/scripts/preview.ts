import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'

import { apiRoutes } from '../src/config/api-routes.config.js'

const assets = new Map<string, [string, string]>([
  ['/', ['src/pages/login.html', 'text/html']],
  ['/login', ['src/pages/login.html', 'text/html']],
  ['/register', ['src/pages/register.html', 'text/html']],
  ['/market', ['src/pages/market.html', 'text/html']],
  ['/js/account.js', ['dist/js/account.js', 'text/javascript']],
  ['/images/market.svg', ['src/images/market.svg', 'image/svg+xml']],
  ['/js/login.js', ['dist/js/login.js', 'text/javascript']],
  ['/js/register.js', ['dist/js/register.js', 'text/javascript']],
  ['/js/api.js', ['dist/js/api.js', 'text/javascript']],
  ['/js/config/api-routes.config.js', ['dist/js/config/api-routes.config.js', 'text/javascript']],
  ['/404', ['src/pages/404.html', 'text/html']],
  ['/js/main.js', ['dist/js/main.js', 'text/javascript']],
  ['/css/global.css', ['src/styles/global.css', 'text/css']],
  ['/css/components.css', ['src/styles/components.css', 'text/css']],
])

export function createPreviewServer() {
  return createServer((request, response) => {
    if (request.url === apiRoutes.auth.me && request.method === 'GET') {
      response.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
      response.end(JSON.stringify({ id: 'preview', email: 'preview@example.com' }))
      return
    }
    if (request.url === apiRoutes.auth.logout && request.method === 'POST') {
      response.writeHead(204, { 'Cache-Control': 'no-store' }).end()
      return
    }
    const asset = assets.get(request.url ?? '')
    if (!asset || request.method !== 'GET') {
      response.writeHead(404).end()
      return
    }
    const [file, type] = asset
    readFile(new URL('../../' + file, import.meta.url)).then(
      (content) => {
        response.writeHead(request.url === '/404' ? 404 : 200, {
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
