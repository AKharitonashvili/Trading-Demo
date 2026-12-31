import type { Preferences } from '@trading-demo/contracts'

import { languages, themes } from '../constants/preferences.constants.js'

export function isPreferencesPatch(body: unknown): body is Partial<Preferences> {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return false
  }

  const keys = Object.keys(body)

  if (!keys.length || keys.some((key) => key !== 'theme' && key !== 'language')) {
    return false
  }

  return (
    (!('theme' in body) || themes.some((theme) => theme === body.theme)) &&
    (!('language' in body) || languages.some((language) => language === body.language))
  )
}
