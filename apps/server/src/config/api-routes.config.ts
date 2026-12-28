const apiBase = '/api'
const authBase = `${apiBase}/auth`

export const apiRoutes = {
  health: `${apiBase}/health`,
  auth: {
    register: `${authBase}/register`,
    login: `${authBase}/login`,
    logout: `${authBase}/logout`,
    me: `${authBase}/me`,
  },
} as const
