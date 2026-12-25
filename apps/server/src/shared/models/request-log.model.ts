export type RequestLog = {
  requestId: string
  method: string
  path: string
  status: number | null
  durationMs: number
  outcome: 'completed' | 'interrupted'
}
