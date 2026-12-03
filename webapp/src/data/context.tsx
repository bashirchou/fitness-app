import { createContext, useContext, useMemo, useRef, useState, type ReactNode } from 'react'
import { ApiClient, type DataMode } from './api'
import type { Session } from './types'

const DEFAULT_URL = import.meta.env.VITE_API_URL || 'http://localhost:8080'

type ContextValue = {
  mode: DataMode
  setMode: (mode: DataMode) => void
  apiUrl: string
  setApiUrl: (url: string) => void
  api: ApiClient
  session: Session | null
  login: (email: string, password: string) => Promise<void>
  signup: (email: string, password: string) => Promise<void>
  forgotPassword: (email: string) => Promise<string>
  logout: () => void
}

const DataContext = createContext<ContextValue | null>(null)

export function DataProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<DataMode>(import.meta.env.VITE_DATA_SOURCE === 'mock' ? 'mock' : 'db')
  const [apiUrl, setApiUrl] = useState(DEFAULT_URL)
  const [session, setSession] = useState<Session | null>(() => {
    try { return JSON.parse(localStorage.getItem('fitness-session') || 'null') } catch { return null }
  })
  const tokenRef = useRef<string | null>(session?.token || null)
  const urlRef = useRef(apiUrl)
  urlRef.current = apiUrl
  const api = useMemo(() => new ApiClient(() => urlRef.current, () => tokenRef.current), [])

  const start = (value: Session) => {
    tokenRef.current = value.token
    setSession(value)
    localStorage.setItem('fitness-session', JSON.stringify(value))
  }

  const value: ContextValue = {
    mode,
    setMode: (next) => { tokenRef.current = null; setSession(null); localStorage.removeItem('fitness-session'); setModeState(next) },
    apiUrl,
    setApiUrl,
    api,
    session,
    login: async (email, password) => start(await api.login(email, password)),
    signup: async (email, password) => start(await api.signup(email, password)),
    forgotPassword: async (email) => (await api.forgotPassword(email)).message || 'If an account exists for this email, we sent reset instructions.',
    logout: () => { tokenRef.current = null; setSession(null); localStorage.removeItem('fitness-session') },
  }

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>
}

export function useData() {
  const value = useContext(DataContext)
  if (!value) throw new Error('useData must be used inside DataProvider')
  return value
}
