import { isIP } from 'node:net'

const localHost = '127.0.0.1'
const allInterfaces = '0.0.0.0'
const defaultPort = '3000'
const maxPort = 65535

export function loadConfig(env: NodeJS.ProcessEnv) {
  const value = env.PORT ?? defaultPort
  const port = Number(value)

  if (!/^\d+$/.test(value) || port < 1 || port > maxPort) {
    throw new Error('Invalid PORT. Expected an integer from 1 to 65535.')
  }

  const host = env.HOST ?? (env.RENDER_EXTERNAL_URL ? allInterfaces : localHost)
  const family = isIP(host)

  if (host !== 'localhost' && (!family || host.includes('%'))) {
    throw new Error('Invalid HOST. Expected an IP address or localhost without a port.')
  }

  const urlHost = family === 6 ? `[${host}]` : host
  const browserHost = host === allInterfaces ? localHost : urlHost.replace('[::]', '[::1]')
  const origin = URL.parse(
    env.APP_ORIGIN ?? env.RENDER_EXTERNAL_URL ?? `http://${browserHost}:${String(port)}`,
  )

  if (
    !origin ||
    !['http:', 'https:'].includes(origin.protocol) ||
    origin.href !== origin.origin + '/'
  ) {
    throw new Error('Invalid APP_ORIGIN. Expected an HTTP or HTTPS origin without a path.')
  }

  return { host, port, urlHost, appOrigin: origin.origin, databaseUrl: env.DATABASE_URL }
}
