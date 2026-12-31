import type { PublicAssetEntry } from '../models/public-asset.model.js'

export const publicAssets = [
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
  ['/js/main.js', ['dist/js/main.js', 'text/javascript']],
  ['/js/theme.js', ['dist/js/theme.js', 'text/javascript']],
  ['/js/settings.js', ['dist/js/settings.js', 'text/javascript']],
  ['/js/locales/en.json', ['dist/js/locales/en.json', 'application/json']],
  ['/js/locales/ka.json', ['dist/js/locales/ka.json', 'application/json']],
  ['/js/locales/ru.json', ['dist/js/locales/ru.json', 'application/json']],
  ['/js/i18n.js', ['dist/js/i18n.js', 'text/javascript']],
  ['/js/language.js', ['dist/js/language.js', 'text/javascript']],
  ['/js/config/languages.config.js', ['dist/js/config/languages.config.js', 'text/javascript']],
  ['/js/config/theme.config.js', ['dist/js/config/theme.config.js', 'text/javascript']],
  ['/css/global.css', ['src/styles/global.css', 'text/css']],
  ['/css/components.css', ['src/styles/components.css', 'text/css']],
] as const satisfies readonly PublicAssetEntry[]
