import type { IncomingMessage, ServerResponse } from 'node:http'

export type Handler = (
  request: IncomingMessage,
  response: ServerResponse,
  body?: unknown,
) => void | Promise<void>

export type RouteMatch =
  | { path: string; handler: Handler }
  | { path: null; status: 404; code: 'NOT_FOUND' }
  | { path: string; status: 405; code: 'METHOD_NOT_ALLOWED'; allow: string }

export interface Router {
  get(path: string, handler: Handler): void
  post(path: string, handler: Handler): void
  patch(path: string, handler: Handler): void
  match(method: string, url: string): RouteMatch
}
