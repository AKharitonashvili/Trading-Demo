import { createServer } from 'node:http'

export function createAppServer() {
  return createServer((_request, response) => {
    response.writeHead(404).end()
  })
}

if (import.meta.main) {
  const port = 3000
  createAppServer().listen(port, '127.0.0.1', () => {
    console.log(`Trading Demo listening at http://127.0.0.1:${String(port)}`)
  })
}
