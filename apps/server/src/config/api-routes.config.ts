const apiBase = '/api'
const authBase = `${apiBase}/auth`
const marketBase = `${apiBase}/market`

export const apiRoutes = {
  health: `${apiBase}/health`,
  preferences: `${apiBase}/preferences`,
  market: {
    symbols: `${marketBase}/symbols`,
  },
  auth: {
    register: `${authBase}/register`,
    login: `${authBase}/login`,
    logout: `${authBase}/logout`,
    me: `${authBase}/me`,
  },
} as const
