import type en from '../../locales/en.json'
import type { Preferences } from '@trading-demo/contracts'

export type Language = Preferences['language']

export type MessageKey = keyof typeof en

export type Dictionary = Record<MessageKey, string>

export type LanguageLoaders = Record<Language, () => Promise<{ default: Dictionary }>>
