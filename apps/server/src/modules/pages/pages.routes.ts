import { publicAssets } from '@trading-demo/public-assets'

import { authorizePage } from '../../middleware/authorize.middleware.js'
import { serveFile } from './handlers/static-file.handler.js'
import type { SessionService } from '../auth/models/auth.model.js'
import type { Handler, Router } from '../../shared/models/router.model.js'

export const missingPage = serveFile('src/pages/404.html', 'text/html', 404)

function redirect(location: string): Handler {
  return (_request, response) => {
    response.writeHead(302, { Location: location, 'Cache-Control': 'no-store' }).end()
  }
}

const serveMarket = serveFile('src/pages/market.html', 'text/html')

const marketPage: Handler = (request, response) => {
  response.setHeader('X-Robots-Tag', 'noindex, nofollow')
  serveMarket(request, response)
}

export function registerPageRoutes(router: Router, sessions: SessionService | undefined) {
  const toLogin = redirect('/login')
  const toMarket = redirect('/market')
  const login = serveFile('src/pages/login.html', 'text/html')
  const register = serveFile('src/pages/register.html', 'text/html')
  router.get('/', authorizePage(sessions, toLogin, toMarket))
  router.get('/login', authorizePage(sessions, login, toMarket))
  router.get('/register', authorizePage(sessions, register, toMarket))
  router.get('/market', authorizePage(sessions, toLogin, marketPage))
  router.get('/404', missingPage)

  for (const [path, [file, contentType]] of publicAssets) {
    router.get(path, serveFile(file, contentType))
  }
}
