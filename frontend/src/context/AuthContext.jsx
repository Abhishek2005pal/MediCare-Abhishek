import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react'
import { useNavigate } from 'react-router-dom'
import api, { TOKEN_KEY, UNAUTHORIZED_EVENT } from '../api/axios'
import { ROLE_HOME } from '../utils/roles'

export const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const navigate = useNavigate()
  const [user, setUser] = useState(null)
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY))
  const [loading, setLoading] = useState(true)
  const [sessionError, setSessionError] = useState(null)

  useEffect(() => {
    let active = true
    const storedToken = localStorage.getItem(TOKEN_KEY)

    if (!storedToken) {
      setLoading(false)
      return () => {
        active = false
      }
    }

    setToken(storedToken)
    api
      .get('/auth/me')
      .then(({ data }) => {
        if (active) setUser(data.user)
      })
      .catch((error) => {
        if (active) {
          setSessionError(
            error.response?.data?.message || 'Unable to restore your session.',
          )
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    function clearSession() {
      setToken(null)
      setUser(null)
      setLoading(false)
    }

    window.addEventListener(UNAUTHORIZED_EVENT, clearSession)
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, clearSession)
  }, [])

  const login = useCallback(
    async (credentials) => {
      const { data } = await api.post('/auth/login', credentials)
      localStorage.setItem(TOKEN_KEY, data.token)
      setToken(data.token)
      setUser(data.user)
      setSessionError(null)
      navigate(ROLE_HOME[data.user.role] || '/403', { replace: true })
      return data
    },
    [navigate],
  )

  const register = useCallback(async (details) => {
    const { data } = await api.post('/auth/register', details)
    return data.user
  }, [])

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY)
    setToken(null)
    setUser(null)
    setSessionError(null)
    navigate('/login', { replace: true })
  }, [navigate])

  const updateUser = useCallback((nextUser) => {
    setUser(nextUser)
  }, [])

  const value = useMemo(
    () => ({
      login,
      register,
      logout,
      updateUser,
      user,
      token,
      loading,
      sessionError,
    }),
    [login, register, logout, updateUser, user, token, loading, sessionError],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
