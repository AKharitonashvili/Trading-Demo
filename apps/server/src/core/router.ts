import type { IncomingMessage, ServerResponse } from 'node:http'

export type Handler = (
  request: IncomingMessage,
  response: ServerResponse,
  body?: unknown,
) => void | Promise<void>
export type Router = ReturnType<typeof createRouter>
type Match =
  | { handler: Handler }
  | { status: 404; code: 'NOT_FOUND' }
  | { status: 405; code: 'METHOD_NOT_ALLOWED'; allow: string }

export function createRouter() {
  const routes = new Map<string, Map<string, Handler>>()

  function register(method: string, path: string, handler: Handler) {
    const methods = routes.get(path) ?? new Map<string, Handler>()
    if (methods.has(method)) {
      throw new Error(`Duplicate route: ${method} ${path}`)
    }
    methods.set(method, handler)
    routes.set(path, methods)
  }

  function match(method: string, url: string): Match {
    const [path = ''] = url.split('?', 1)
    const methods = routes.get(path)
    if (!methods) {
      return { status: 404, code: 'NOT_FOUND' }
    }

    const handler = methods.get(method)
    if (!handler) {
      return { status: 405, code: 'METHOD_NOT_ALLOWED', allow: [...methods.keys()].join(', ') }
    }
    return { handler }
  }

  return {
    get(path: string, handler: Handler) {
      register('GET', path, handler)
    },
    post(path: string, handler: Handler) {
      register('POST', path, handler)
    },
    patch(path: string, handler: Handler) {
      register('PATCH', path, handler)
    },
    match,
  }
}
