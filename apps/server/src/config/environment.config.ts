const defaultPort = '3000'
const maxPort = 65535

export function loadConfig(env: NodeJS.ProcessEnv) {
  const value = env.PORT ?? defaultPort
  const port = Number(value)

  if (!/^\d+$/.test(value) || port < 1 || port > maxPort) {
    throw new Error('Invalid PORT. Expected an integer from 1 to 65535.')
  }

  const host = env.RENDER_EXTERNAL_URL ? '0.0.0.0' : '127.0.0.1'
  const origin = URL.parse(
    env.APP_ORIGIN ?? env.RENDER_EXTERNAL_URL ?? `http://127.0.0.1:${String(port)}`,
  )

  if (
    !origin ||
    !['http:', 'https:'].includes(origin.protocol) ||
    origin.href !== origin.origin + '/'
  ) {
    throw new Error('Invalid APP_ORIGIN. Expected an HTTP or HTTPS origin without a path.')
  }

  return { host, port, appOrigin: origin.origin, databaseUrl: env.DATABASE_URL }
}
