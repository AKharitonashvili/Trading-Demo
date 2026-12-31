export type PublicAsset =
  | readonly [file: `dist/js/${string}.js`, contentType: 'text/javascript']
  | readonly [file: `dist/js/${string}.json`, contentType: 'application/json']
  | readonly [file: `src/styles/${string}.css`, contentType: 'text/css']
  | readonly [file: `src/images/${string}.svg`, contentType: 'image/svg+xml']

export type PublicAssetEntry = readonly [path: `/${string}`, asset: PublicAsset]
