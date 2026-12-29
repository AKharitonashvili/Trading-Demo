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
  router.get('/css/global.css', serveFile('src/styles/global.css', 'text/css'))
  router.get('/css/components.css', serveFile('src/styles/components.css', 'text/css'))
  router.get('/js/main.js', serveFile('dist/js/main.js', 'text/javascript'))
  router.get('/js/theme.js', serveFile('dist/js/theme.js', 'text/javascript'))
  router.get('/js/settings.js', serveFile('dist/js/settings.js', 'text/javascript'))
  router.get('/js/locales/en.json', serveFile('dist/js/locales/en.json', 'application/json'))
  router.get('/js/locales/ka.json', serveFile('dist/js/locales/ka.json', 'application/json'))
  router.get('/js/locales/ru.json', serveFile('dist/js/locales/ru.json', 'application/json'))
  router.get('/js/i18n.js', serveFile('dist/js/i18n.js', 'text/javascript'))
  router.get('/js/language.js', serveFile('dist/js/language.js', 'text/javascript'))
  router.get(
    '/js/config/languages.config.js',
    serveFile('dist/js/config/languages.config.js', 'text/javascript'),
  )
  router.get(
    '/js/config/theme.config.js',
    serveFile('dist/js/config/theme.config.js', 'text/javascript'),
  )
  router.get('/js/account.js', serveFile('dist/js/account.js', 'text/javascript'))
  router.get('/js/api.js', serveFile('dist/js/api.js', 'text/javascript'))
  router.get(
    '/js/shared/constants/api-errors.constants.js',
    serveFile('dist/js/shared/constants/api-errors.constants.js', 'text/javascript'),
  )
  router.get(
    '/js/config/api-routes.config.js',
    serveFile('dist/js/config/api-routes.config.js', 'text/javascript'),
  )
  router.get('/js/login.js', serveFile('dist/js/login.js', 'text/javascript'))
  router.get('/js/register.js', serveFile('dist/js/register.js', 'text/javascript'))
  router.get('/images/market.svg', serveFile('src/images/market.svg', 'image/svg+xml'))
}
