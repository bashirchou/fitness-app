import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react'
import { ApiClient } from './api'
import type { Session } from './types'

const DEFAULT_URL = import.meta.env.VITE_API_URL || 'http://localhost:8080'

type ContextValue = {
  apiUrl: string
  setApiUrl: (url: string) => void
  api: ApiClient
  session: Session | null
  updateSessionUser: (patch: Partial<Session['user']>) => void
  login: (email: string, password: string) => Promise<void>
  signup: (email: string, password: string) => Promise<string>
  forgotPassword: (email: string) => Promise<string>
  resendConfirmation: (email: string) => Promise<string>
  resetPassword: (token: string, password: string) => Promise<void>
  confirmEmail: (token: string) => Promise<void>
  logout: () => void
  notify: (message: string, type?: 'success' | 'error') => void
}

const DataContext = createContext<ContextValue | null>(null)

export function DataProvider({ children }: { children: ReactNode }) {
  const [apiUrl, setApiUrl] = useState(DEFAULT_URL)
  const [session, setSession] = useState<Session | null>(() => {
    try { return JSON.parse(localStorage.getItem('fitness-session') || 'null') } catch { return null }
  })
  const tokenRef = useRef<string | null>(session?.token || null)
  const urlRef = useRef(apiUrl)
  urlRef.current = apiUrl

  const logout = useCallback(() => {
    tokenRef.current = null
    setSession(null)
    localStorage.removeItem('fitness-session')
  }, [])

  const api = useMemo(() => new ApiClient(() => urlRef.current, () => tokenRef.current, logout), [logout])

  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null)
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const notify = useCallback((message: string, type: 'success' | 'error' = 'success') => {
    if (toastTimer.current) clearTimeout(toastTimer.current)
    setToast({ message, type })
    toastTimer.current = setTimeout(() => setToast(null), 3200)
  }, [])

  const start = useCallback((value: Session) => {
    tokenRef.current = value.token
    setSession(value)
    localStorage.setItem('fitness-session', JSON.stringify(value))
  }, [])

  const updateSessionUser = useCallback((patch: Partial<Session['user']>) => {
    setSession((current) => {
      if (!current) return current
      const next = { ...current, user: { ...current.user, ...patch } }
      localStorage.setItem('fitness-session', JSON.stringify(next))
      return next
    })
  }, [])

  const value: ContextValue = {
    apiUrl,
    setApiUrl,
    api,
    session,
    updateSessionUser,
    login: async (email, password) => start(await api.login(email, password)),
    signup: async (email, password) => (await api.signup(email, password)).message || 'Account created. Please confirm your email before logging in.',
    forgotPassword: async (email) => (await api.forgotPassword(email)).message || 'If an account exists for this email, we sent reset instructions.',
    resendConfirmation: async (email) => (await api.resendConfirmation(email)).message || 'If this account is pending verification, we sent a confirmation email.',
    resetPassword: async (token, password) => { await api.resetPassword(token, password) },
    confirmEmail: async (token) => { await api.confirmEmail(token) },
    logout,
    notify,
  }

  return <DataContext.Provider value={value}>
    {children}
    {toast ? <div className={`app-toast app-toast-${toast.type}`} role="status" aria-live="polite">
      <span>{toast.type === 'success' ? '✓' : '!'}</span>
      {toast.message}
    </div> : null}
  </DataContext.Provider>
}

export function useData() {
  const value = useContext(DataContext)
  if (!value) throw new Error('useData must be used inside DataProvider')
  return value
}
