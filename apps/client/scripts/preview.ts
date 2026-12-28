import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'

const assets = new Map<string, [string, string]>([
  ['/', ['src/pages/login.html', 'text/html']],
  ['/login', ['src/pages/login.html', 'text/html']],
  ['/register', ['src/pages/register.html', 'text/html']],
  ['/images/market.svg', ['src/images/market.svg', 'image/svg+xml']],
  ['/js/login.js', ['dist/js/login.js', 'text/javascript']],
  ['/js/register.js', ['dist/js/register.js', 'text/javascript']],
  ['/js/api.js', ['dist/js/api.js', 'text/javascript']],
  ['/404', ['src/pages/404.html', 'text/html']],
  ['/js/main.js', ['dist/js/main.js', 'text/javascript']],
  ['/css/global.css', ['src/styles/global.css', 'text/css']],
  ['/css/components.css', ['src/styles/components.css', 'text/css']],
])

export function createPreviewServer() {
  return createServer((request, response) => {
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
