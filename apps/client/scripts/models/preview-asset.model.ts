export type PreviewAsset = readonly [
  file: string,
  contentType: 'text/html' | 'text/javascript' | 'text/css' | 'image/svg+xml' | 'application/json',
  status?: 200 | 404,
]
