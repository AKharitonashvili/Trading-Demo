import type { AccountCredentials } from '../models/user.model.js'

const maxEmailLength = 254
const maxLocalLength = 64
const minPasswordLength = 9
const maxPasswordLength = 15
const localPart = /^[a-z0-9!#$%&'*+/=?^_`{|}~.-]+$/
const domainLabel = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/

export function normalizeEmail(email: string) {
  return email.trim().toLowerCase()
}

function validEmail(email: string) {
  if (email.length > maxEmailLength) {
    return false
  }

  const [local, domain, extra] = email.split('@')

  if (!local || !domain || extra !== undefined || local.length > maxLocalLength) {
    return false
  }

  if (
    !localPart.test(local) ||
    local.startsWith('.') ||
    local.endsWith('.') ||
    local.includes('..')
  ) {
    return false
  }

  const labels = domain.split('.')

  return labels.length > 1 && labels.every((label) => domainLabel.test(label))
}

export function validPassword(password: string) {
  const length = Array.from(password).length

  return (
    length >= minPasswordLength &&
    length <= maxPasswordLength &&
    !/[\s\p{Surrogate}]/u.test(password)
  )
}

export function validateCredentials(input: unknown): AccountCredentials | null {
  if (!input || typeof input !== 'object' || !('email' in input) || !('password' in input)) {
    return null
  }

  if (typeof input.email !== 'string' || typeof input.password !== 'string') {
    return null
  }

  const email = normalizeEmail(input.email)

  if (!validEmail(email) || !validPassword(input.password)) {
    return null
  }

  return { email, password: input.password }
}
