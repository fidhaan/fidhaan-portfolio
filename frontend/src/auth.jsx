import { createContext, useContext, useEffect, useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { api, tokens } from './api'

const AuthCtx = createContext(null)
export const useAuth = () => useContext(AuthCtx)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(!!tokens.get())

  // Validate any stored token with the server on load.
  useEffect(() => {
    if (!tokens.get()) return
    api('/auth/me/', { auth: true })
      .then(setUser)
      .catch(() => tokens.clear())
      .finally(() => setLoading(false))
  }, [])

  async function login(username, password) {
    const t = await api('/auth/login/', { method: 'POST', body: { username, password } })
    tokens.set(t)
    try {
      setUser(await api('/auth/me/', { auth: true }))
    } catch (e) {
      tokens.clear()
      throw new Error('This account is not allowed to access the admin area.')
    }
  }

  async function logout() {
    const t = tokens.get()
    if (t?.refresh) {
      await api('/auth/logout/', { method: 'POST', body: { refresh: t.refresh } }).catch(() => {})
    }
    tokens.clear()
    setUser(null)
  }

  return <AuthCtx.Provider value={{ user, setUser, loading, login, logout }}>{children}</AuthCtx.Provider>
}

export function RequireAdmin({ children }) {
  const { user, loading } = useAuth()
  const location = useLocation()
  if (loading) return <div className="center-screen">Checking session…</div>
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  return children
}
