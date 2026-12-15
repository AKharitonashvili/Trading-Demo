import { createPreviewServer } from './preview.js'

createPreviewServer().listen(4174, '127.0.0.1', () => {
  console.log('Login preview at http://127.0.0.1:4174/')
})
