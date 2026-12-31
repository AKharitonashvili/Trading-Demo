export type SettingsAccess = 'guest' | 'optional' | 'required'

export type SettingsEvents = {
  onExpired: () => void
  onLoadFailed: () => void
  onSaveFailed: (retry?: () => Promise<void>) => void
  onSaved: () => void
}
