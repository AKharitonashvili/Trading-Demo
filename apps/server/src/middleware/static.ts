import { readFile } from 'node:fs'

import type { Handler } from '../core/router.js'

const clientRoot = new URL('../../../../client/', import.meta.url)
const pagePolicy = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data:",
  "object-src 'none'",
  "base-uri 'none'",
  "frame-ancestors 'none'",
  "form-action 'self'",
].join('; ')

export function serveFile(
  file: string,
  type: 'text/html' | 'text/css' | 'text/javascript' | 'image/svg+xml',
  status = 200,
) {
  const location = new URL(file, clientRoot)

  return ((_request, response) => {
    readFile(location, (error, content) => {
      if (error) {
        if (error.code === 'ENOENT') {
          response.writeHead(404, { 'Cache-Control': 'no-store' }).end()
          return
        }
        response.writeHead(500, { 'Cache-Control': 'no-store' }).end('Unable to load resource')
        return
      }
      if (type === 'text/html') {
        response.setHeader('Content-Security-Policy', pagePolicy)
      }
      response.writeHead(status, {
        'Content-Type': type + '; charset=utf-8',
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'no-store',
      })
      response.end(content)
    })
  }) satisfies Handler
}
