const defaultPort = '3000'
const maxPort = 65535

export function loadConfig(env: NodeJS.ProcessEnv) {
  const value = env.PORT ?? defaultPort
  const port = Number(value)
  if (!/^\d+$/.test(value) || port < 1 || port > maxPort) {
    throw new Error('Invalid PORT. Expected an integer from 1 to 65535.')
  }

  return { port, databaseUrl: env.DATABASE_URL }
}
