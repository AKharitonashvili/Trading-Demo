import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'

const assets = new Map<string, [string, string]>([
  ['/', ['src/views/login.html', 'text/html']],
  ['/js/main.js', ['public/js/main.js', 'text/javascript']],
  ['/css/global.css', ['public/css/global.css', 'text/css']],
  ['/css/components.css', ['public/css/components.css', 'text/css']],
])

createServer((request, response) => {
  const asset = assets.get(request.url ?? '')
  if (!asset || request.method !== 'GET') {
    response.writeHead(404).end()
    return
  }
  const [file, type] = asset
  readFile(file).then(
    (content) => {
      response.writeHead(200, {
        'Content-Type': type + '; charset=utf-8',
        'Cache-Control': 'no-store',
      })
      response.end(content)
    },
    () => {
      response.writeHead(500).end('Missing preview file. Run npm run build.')
    },
  )
}).listen(4174, '127.0.0.1', () => {
  console.log('Login preview at http://127.0.0.1:4174/')
})
