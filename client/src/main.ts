const theme = document.querySelector<HTMLButtonElement>('#theme')
const systemTheme = window.matchMedia('(prefers-color-scheme: dark)')

if (theme) {
  const applyTheme = (dark: boolean) => {
    document.documentElement.style.colorScheme = dark ? 'dark' : 'light'
    theme.setAttribute('aria-pressed', String(dark))
  }

  applyTheme(systemTheme.matches)
  theme.hidden = false
  theme.addEventListener('click', () => {
    applyTheme(theme.getAttribute('aria-pressed') !== 'true')
  })
}
