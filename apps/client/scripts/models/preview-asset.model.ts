import type { PublicAsset } from '@trading-demo/public-assets'

export type PreviewAsset =
  PublicAsset | readonly [file: string, contentType: 'text/html', status?: 200 | 404]
