import { createAppServer } from '../../src/app.js'
import { createRouter } from '../../src/core/http/http.router.js'
import { registerPreferencesRoutes } from '../../src/modules/preferences/preferences.routes.js'
import type { SessionService } from '../../src/modules/auth/models/auth.model.js'

const router = createRouter()
const sessions: SessionService = {
  resolve: (token) =>
    Promise.resolve(
      token === 'test-session'
        ? { userId: 'test', tokenDigest: Buffer.alloc(32), expiresAt: new Date(Date.now() + 60000) }
        : null,
    ),
  issue: () => Promise.reject(new Error('Unexpected login')),
  revoke: () => Promise.reject(new Error('Unexpected logout')),
}

registerPreferencesRoutes(router, {
  sessions,
  preferences: {
    get: () => Promise.resolve({ theme: 'light', language: 'ru' }),
    update: () => Promise.reject(new Error('Unexpected account update')),
  },
})

const server = createAppServer('http://localhost', router, sessions)
server.listen(0, '127.0.0.1', () => {
  const address = server.address()

  if (address && typeof address === 'object') {
    process.send?.('http://127.0.0.1:' + String(address.port))
  }
})
