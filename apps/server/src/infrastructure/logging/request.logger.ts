import { styleText } from 'node:util'

import { columnWidths, levelColors } from './config/request-log.config.js'
import {
  logFormats,
  logLevels,
  requestOutcomes,
} from '../../shared/constants/request-log.constants.js'
import type {
  RequestLog,
  RequestLogFormat,
  RequestLogLevel,
} from '../../shared/models/request-log.model.js'

function requestLevel({ status, outcome }: RequestLog): RequestLogLevel {
  if (status !== null && status >= 500) {
    return logLevels.error
  }

  if (outcome === requestOutcomes.interrupted || (status !== null && status >= 400)) {
    return logLevels.warn
  }

  return logLevels.info
}

function formatJson(entry: RequestLog, level: RequestLogLevel) {
  return JSON.stringify({
    timestamp: new Date().toISOString(),
    level: level.toUpperCase(),
    ...entry,
  })
}

function formatLevel(level: RequestLogLevel) {
  const label = level.toUpperCase().padEnd(columnWidths.level)
  const stream = level === logLevels.info ? process.stdout : process.stderr

  return styleText(levelColors[level], label, { stream })
}

function formatText(entry: RequestLog, level: RequestLogLevel) {
  const columns = [
    new Date().toTimeString().slice(0, 8),
    formatLevel(level),
    entry.method.padEnd(columnWidths.method),
    entry.path.padEnd(columnWidths.path),
    String(entry.status ?? '---'),
    `${String(entry.durationMs).padStart(columnWidths.duration)}ms`,
  ]

  if (entry.outcome === requestOutcomes.interrupted) {
    columns.push(entry.outcome)
  }

  return columns.join('  ')
}

export function logRequest(entry: RequestLog, format: RequestLogFormat) {
  const level = requestLevel(entry)
  const formatLine = format === logFormats.json ? formatJson : formatText

  console[level](formatLine(entry, level))
}
