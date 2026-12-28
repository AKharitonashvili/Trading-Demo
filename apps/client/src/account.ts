import type { PublicUser } from '@trading-demo/shared'

import { api } from './api.js'
import { apiRoutes } from './config/api-routes.config.js'

function isPublicUser(value: unknown): value is PublicUser {
  return (
    typeof value === 'object' &&
    value !== null &&
    'id' in value &&
    typeof value.id === 'string' &&
    value.id !== '' &&
    'email' in value &&
    typeof value.email === 'string' &&
    value.email.trim() !== ''
  )
}

function setupAccount() {
  const account = document.querySelector<HTMLElement>('#account')
  const retry = document.querySelector<HTMLButtonElement>('#retry')
  const logout = document.querySelector<HTMLButtonElement>('#logout')
  const feedback = document.querySelector<HTMLElement>('[role="alert"]')

  if (!account || !retry || !logout || !feedback) {
    throw new Error('Missing account controls')
  }

  const accountFailed = (message: string) => {
    account.textContent = ''
    feedback.textContent = message
    retry.hidden = false
  }

  const loadAccount = async () => {
    account.textContent = 'Loading account…'
    feedback.textContent = ''
    retry.hidden = true
    const result = await api.get(apiRoutes.auth.me)

    if (result.status === 401) {
      window.location.replace('/login')

      return
    }

    if (result.ok && result.status === 200 && isPublicUser(result.data)) {
      account.textContent = result.data.email

      return
    }

    accountFailed(result.ok ? 'Could not read your account.' : result.message)
  }

  const refresh = () => {
    logout.disabled = true
    loadAccount()
      .catch(() => {
        accountFailed('Could not load your account.')
      })
      .finally(() => {
        logout.disabled = false
      })
  }

  const signOutFailed = (message: string) => {
    feedback.textContent = message
    logout.textContent = 'Retry sign out'
    logout.disabled = false
    retry.disabled = false
    logout.focus()
  }

  const signOut = async () => {
    logout.disabled = true
    retry.disabled = true
    feedback.textContent = ''
    logout.textContent = 'Signing out…'
    const result = await api.post(apiRoutes.auth.logout)

    if (result.status === 401 || (result.ok && result.status === 204)) {
      window.location.replace('/login')

      return
    }

    signOutFailed(result.ok ? 'Could not confirm sign out.' : result.message)
  }

  retry.addEventListener('click', refresh)
  logout.addEventListener('click', () => {
    signOut().catch(() => {
      signOutFailed('Could not confirm sign out.')
    })
  })
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) {
      window.location.reload()
    }
  })
  refresh()
}

setupAccount()
