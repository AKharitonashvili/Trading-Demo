export const logLevels = {
  info: 'info',
  warn: 'warn',
  error: 'error',
} as const

export const logFormats = {
  text: 'text',
  json: 'json',
} as const

export const requestOutcomes = {
  completed: 'completed',
  interrupted: 'interrupted',
} as const
