import { api } from './api.js'
import { apiRoutes } from './config/api-routes.config.js'
import { errorCodes } from './shared/constants/api-errors.constants.js'
import { setMessage } from './i18n.js'

function setupLogin(form: HTMLFormElement) {
  const fields = form.querySelector('fieldset')
  const email = form.querySelector<HTMLInputElement>('#email')
  const password = form.querySelector<HTMLInputElement>('#password')
  const button = form.querySelector('button')
  const feedback = form.querySelector<HTMLElement>('[role="alert"]')
  const progress = form.querySelector<HTMLElement>('[role="status"]')

  if (!fields || !email || !password || !button || !feedback || !progress) {
    throw new Error('Missing login controls')
  }

  const reset = () => {
    fields.disabled = false
    setMessage(button, 'signIn')
    setMessage(feedback)
    setMessage(progress)
  }

  const submit = async () => {
    if (fields.disabled) {
      return
    }

    if (!email.validity.valid || !password.validity.valid) {
      const field = email.validity.valid ? password : email
      setMessage(feedback, field === password ? 'requiredPassword' : 'invalidEmail')
      field.focus()

      return
    }

    fields.disabled = true
    setMessage(feedback)
    setMessage(button, 'signingIn')
    setMessage(progress, 'signingIn')
    const result = await api.post(apiRoutes.auth.login, {
      email: email.value,
      password: password.value,
    })

    if (result.ok && result.status === 200) {
      password.value = ''
      window.location.replace('/market')

      return
    }

    reset()
    setMessage(feedback, result.ok ? errorCodes.INVALID_RESPONSE : result.code)

    if (!result.ok && result.code === errorCodes.INVALID_CREDENTIALS) {
      password.value = ''
      password.focus()
    } else {
      button.focus()
    }
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault()
    submit().catch(() => {
      reset()
      setMessage(feedback, 'loginFailed')
      button.focus()
    })
  })
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) {
      reset()
    }
  })
  reset()
}

const form = document.querySelector<HTMLFormElement>('#login')

if (form) {
  setupLogin(form)
}
