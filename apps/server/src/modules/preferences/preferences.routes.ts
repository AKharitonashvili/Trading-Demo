import { apiRoutes } from '../../config/api-routes.config.js'
import type { PreferencesOptions } from './models/preferences.model.js'
import type { Router } from '../../shared/models/router.model.js'
import { sendJson } from '../../core/http/http.response.js'
import { getPreferences, patchPreferences } from './controllers/preferences.controller.js'

export function registerPreferencesRoutes(router: Router, options: PreferencesOptions) {
  router.get(apiRoutes.preferences, async (request, response) => {
    sendJson(response, 200, await getPreferences(request, options))
  })
  router.patch(apiRoutes.preferences, async (request, response, body) => {
    sendJson(response, 200, await patchPreferences(request, options, body))
  })
}
