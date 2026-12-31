import { publicAssets } from '@trading-demo/public-assets'

import type { PreviewAsset } from '../models/preview-asset.model.js'

export const previewAssets: ReadonlyMap<string, PreviewAsset> = new Map<string, PreviewAsset>([
  ['/', ['src/pages/login.html', 'text/html']],
  ['/login', ['src/pages/login.html', 'text/html']],
  ['/register', ['src/pages/register.html', 'text/html']],
  ['/market', ['src/pages/market.html', 'text/html']],
  ['/404', ['src/pages/404.html', 'text/html', 404]],
  ...publicAssets,
])
