import type { RequestLog } from '../../shared/models/request-log.model.js'

function requestLevel({ status, outcome }: RequestLog) {
  if (status !== null && status >= 500) {
    return 'ERROR'
  }

  if (outcome === 'interrupted' || (status !== null && status >= 400)) {
    return 'WARN'
  }

  return 'INFO'
}

export function logRequest(entry: RequestLog) {
  console.log(
    JSON.stringify({
      timestamp: new Date().toISOString(),
      level: requestLevel(entry),
      ...entry,
    }),
  )
}
