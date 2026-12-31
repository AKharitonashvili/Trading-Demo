import type { MessageKey } from './shared/models/language.model.js'
import type { PublicUser } from '@trading-demo/contracts'

import { api } from './api.js'
import { apiRoutes } from './config/api-routes.config.js'
import { setMessage } from './i18n.js'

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
  const feedback = document.querySelector<HTMLElement>('#account-error')

  if (!account || !retry || !logout || !feedback) {
    throw new Error('Missing account controls')
  }

  const accountFailed = (message: MessageKey) => {
    setMessage(account)
    setMessage(feedback, message)
    retry.hidden = false
  }

  const loadAccount = async () => {
    account.textContent = ''
    account.dataset.i18n = 'loadingAccount'

    if (!document.documentElement.hasAttribute('data-language-pending')) {
      setMessage(account, 'loadingAccount')
    }

    setMessage(feedback)
    retry.hidden = true
    const result = await api.get(apiRoutes.auth.me)

    if (result.status === 401) {
      window.location.replace('/login')

      return
    }

    if (result.ok && result.status === 200 && isPublicUser(result.data)) {
      delete account.dataset.i18n
      account.textContent = result.data.email

      return
    }

    accountFailed(result.ok ? 'accountFailed' : result.code)
  }

  const refresh = () => {
    logout.disabled = true
    loadAccount()
      .catch(() => {
        accountFailed('accountFailed')
      })
      .finally(() => {
        logout.disabled = false
      })
  }

  const signOutFailed = (message: MessageKey) => {
    setMessage(feedback, message)
    setMessage(logout, 'retryLogout')
    logout.disabled = false
    retry.disabled = false
    logout.focus()
  }

  const signOut = async () => {
    logout.disabled = true
    retry.disabled = true
    setMessage(feedback)
    setMessage(logout, 'signingOut')
    const result = await api.post(apiRoutes.auth.logout)

    if (result.status === 401 || (result.ok && result.status === 204)) {
      window.location.replace('/login')

      return
    }

    signOutFailed(result.ok ? 'logoutFailed' : result.code)
  }

  retry.addEventListener('click', refresh)
  logout.addEventListener('click', () => {
    signOut().catch(() => {
      signOutFailed('logoutFailed')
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
