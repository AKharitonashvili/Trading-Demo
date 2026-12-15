import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'

const files = new Map([
  ['/', 'chart.html'],
  ['/chart.css', 'chart.css'],
  ['/chart.js', 'dist/chart.js'],
  ['/candles.js', 'dist/candles.js'],
  [
    '/charts.mjs',
    'node_modules/lightweight-charts/dist/lightweight-charts.standalone.production.mjs',
  ],
])

createServer((request, response) => {
  const path = files.get(request.url ?? '')
  if (!path || request.method !== 'GET') {
    response.writeHead(404).end()
    return
  }
  const mime = path.endsWith('.html')
    ? 'text/html'
    : path.endsWith('.css')
      ? 'text/css'
      : 'text/javascript'
  readFile(new URL('../' + path, import.meta.url)).then(
    (data) => {
      response.writeHead(200, {
        'Content-Type': mime + '; charset=utf-8',
        'Cache-Control': 'no-store',
      })
      response.end(data)
    },
    () => {
      response.writeHead(500).end('Preview asset missing. Rebuild the chart.')
    },
  )
}).listen(4173, '127.0.0.1', () => {
  console.log('Chart replay at http://127.0.0.1:4173/')
})
