const apiBase = '/api'
const authBase = `${apiBase}/auth`

export const apiRoutes = {
  health: `${apiBase}/health`,
  preferences: `${apiBase}/preferences`,
  auth: {
    register: `${authBase}/register`,
    login: `${authBase}/login`,
    logout: `${authBase}/logout`,
    me: `${authBase}/me`,
  },
} as const
