import { createPreviewServer } from './preview.js'
import { previewHost, previewPort } from './config/preview.config.js'

createPreviewServer().listen(previewPort, previewHost, () => {
  console.log(`Login preview at http://${previewHost}:${String(previewPort)}/`)
})
