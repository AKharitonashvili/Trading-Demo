import type { Router } from '../../shared/models/router.model.js'
import { serveFile } from './handlers/static-file.handler.js'

export const missingPage = serveFile('src/pages/404.html', 'text/html', 404)

export function registerPageRoutes(router: Router) {
  router.get('/', (_request, response) => {
    response.writeHead(302, { Location: '/login', 'Cache-Control': 'no-store' }).end()
  })
  router.get('/login', serveFile('src/pages/login.html', 'text/html'))
  router.get('/register', serveFile('src/pages/register.html', 'text/html'))
  router.get('/404', missingPage)
  router.get('/css/global.css', serveFile('src/styles/global.css', 'text/css'))
  router.get('/css/components.css', serveFile('src/styles/components.css', 'text/css'))
  router.get('/js/main.js', serveFile('dist/js/main.js', 'text/javascript'))
  router.get('/js/api.js', serveFile('dist/js/api.js', 'text/javascript'))
  router.get('/js/register.js', serveFile('dist/js/register.js', 'text/javascript'))
  router.get('/images/market.svg', serveFile('src/images/market.svg', 'image/svg+xml'))
}
