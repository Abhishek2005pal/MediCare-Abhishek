import axios from 'axios'

export const TOKEN_KEY = 'medicare_token'
export const UNAUTHORIZED_EVENT = 'medicare:unauthorized'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
  headers: {
    'Content-Type': 'application/json',
  },
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY)

  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }

  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const isIncorrectCurrentPassword =
      error.response?.status === 401 &&
      error.config?.url?.replace(/\/+$/, '').endsWith('/profile/password') &&
      error.response?.data?.message === 'Current password is incorrect.'

    if (error.response?.status === 401 && !isIncorrectCurrentPassword) {
      localStorage.removeItem(TOKEN_KEY)
      window.dispatchEvent(new Event(UNAUTHORIZED_EVENT))

      if (window.location.pathname !== '/login') {
        window.location.assign('/login')
      }
    }

    return Promise.reject(error)
  },
)

export default api
