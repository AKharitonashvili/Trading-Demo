import { api } from './api.js'
import { apiRoutes } from './config/api-routes.config.js'
import { errorCodes } from './shared/constants/api-errors.constants.js'

const minPasswordLength = 9
const maxPasswordLength = 15

function setupRegistration(form: HTMLFormElement) {
  const fields = form.querySelector('fieldset')
  const email = form.querySelector<HTMLInputElement>('#email')
  const password = form.querySelector<HTMLInputElement>('#password')
  const button = form.querySelector('button')
  const feedback = form.querySelector<HTMLElement>('[role="alert"]')
  const progress = form.querySelector<HTMLElement>('[role="status"]')

  if (!fields || !email || !password || !button || !feedback || !progress) {
    throw new Error('Missing registration controls')
  }

  const label = button.textContent
  fields.disabled = false

  const showError = (message: string, field?: HTMLInputElement) => {
    feedback.textContent = message

    if (field) {
      field.setAttribute('aria-invalid', 'true')
      field.focus()
    }
  }

  const reset = () => {
    fields.disabled = false
    button.textContent = label
    feedback.textContent = ''
    progress.textContent = ''
    email.removeAttribute('aria-invalid')
    password.removeAttribute('aria-invalid')
  }

  const submit = async () => {
    if (fields.disabled) {
      return
    }

    reset()

    if (!email.validity.valid || !email.value.split('@')[1]?.includes('.')) {
      showError('Enter a valid email address.', email)

      return
    }

    const length = Array.from(password.value).length

    if (
      length < minPasswordLength ||
      length > maxPasswordLength ||
      /[\s\p{Surrogate}]/u.test(password.value)
    ) {
      showError('Use 9–15 characters without spaces.', password)

      return
    }

    fields.disabled = true
    button.textContent = 'Creating account…'
    progress.textContent = button.textContent
    const result = await api.post(apiRoutes.auth.register, {
      email: email.value,
      password: password.value,
    })

    if (result.ok && result.status === 201) {
      password.value = ''
      window.location.assign('/login#registered')

      return
    }

    reset()

    if (result.ok) {
      showError('Unexpected response. Please try again.')

      return
    }

    showError(result.message, result.code === errorCodes.EMAIL_IN_USE ? email : undefined)
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault()
    submit().catch(() => {
      reset()
      showError('Could not create the account. Please try again.')
    })
  })
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) {
      reset()
    }
  })
}

const form = document.querySelector<HTMLFormElement>('#register')

if (form) {
  setupRegistration(form)
}
