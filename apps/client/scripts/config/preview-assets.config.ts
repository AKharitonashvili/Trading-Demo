import type { PreviewAsset } from '../models/preview-asset.model.js'

export const previewAssets: ReadonlyMap<string, PreviewAsset> = new Map<string, PreviewAsset>([
  ['/', ['src/pages/login.html', 'text/html']],
  ['/login', ['src/pages/login.html', 'text/html']],
  ['/register', ['src/pages/register.html', 'text/html']],
  ['/market', ['src/pages/market.html', 'text/html']],
  ['/js/account.js', ['dist/js/account.js', 'text/javascript']],
  ['/images/market.svg', ['src/images/market.svg', 'image/svg+xml']],
  ['/js/login.js', ['dist/js/login.js', 'text/javascript']],
  ['/js/register.js', ['dist/js/register.js', 'text/javascript']],
  ['/js/api.js', ['dist/js/api.js', 'text/javascript']],
  [
    '/js/shared/constants/api-errors.constants.js',
    ['dist/js/shared/constants/api-errors.constants.js', 'text/javascript'],
  ],
  ['/js/config/api-routes.config.js', ['dist/js/config/api-routes.config.js', 'text/javascript']],
  ['/404', ['src/pages/404.html', 'text/html', 404]],
  ['/js/main.js', ['dist/js/main.js', 'text/javascript']],
  ['/js/theme.js', ['dist/js/theme.js', 'text/javascript']],
  ['/js/config/theme.config.js', ['dist/js/config/theme.config.js', 'text/javascript']],
  ['/css/global.css', ['src/styles/global.css', 'text/css']],
  ['/css/components.css', ['src/styles/components.css', 'text/css']],
])
