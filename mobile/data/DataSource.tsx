import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { createHttpApi } from './httpApi';
import { createMockApi } from './mockApi';
import { Api, DataMode, Session } from './types';

type DataSourceValue = {
  mode: DataMode;
  setMode: (mode: DataMode) => void;
  api: Api;
  session: Session | null;
  login: (email: string, password: string) => Promise<void>;
  signup: (email: string, password: string) => Promise<string>;
  forgotPassword: (email: string) => Promise<string>;
  resendConfirmation: (email: string) => Promise<string>;
  loginWithGoogle: (idToken: string) => Promise<void>;
  logout: () => void;
  apiUrl: string;
  setApiUrl: (url: string) => void;
};

const DataSourceContext = createContext<DataSourceValue | null>(null);

const DEFAULT_API_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:8080';
const DEFAULT_MODE: DataMode = process.env.EXPO_PUBLIC_DATA_SOURCE === 'mock' ? 'mock' : 'db';

export function DataSourceProvider({ children }: { children: React.ReactNode }) {
  const [mode, setModeState] = useState<DataMode>(DEFAULT_MODE);
  const [session, setSession] = useState<Session | null>(null);
  const [apiUrl, setApiUrl] = useState(DEFAULT_API_URL);

  const tokenRef = useRef<string | null>(null);
  const urlRef = useRef(apiUrl);
  urlRef.current = apiUrl;

  const httpApi = useMemo(() => createHttpApi(() => urlRef.current, () => tokenRef.current), []);
  const mockApi = useMemo(() => createMockApi(), []);
  const api = mode === 'mock' ? mockApi : httpApi;

  const start = useCallback((s: Session) => {
    tokenRef.current = s.token;
    setSession(s);
  }, []);

  const logout = useCallback(() => {
    tokenRef.current = null;
    setSession(null);
  }, []);

  // Switching data source signs out so session data never leaks between modes.
  const setMode = useCallback(
    (next: DataMode) => {
      logout();
      setModeState(next);
    },
    [logout],
  );

  const value = useMemo<DataSourceValue>(
    () => ({
      mode,
      setMode,
      api,
      session,
      login: async (email, password) => start(await api.login(email, password)),
      signup: async (email, password) => (await api.signup(email, password)).message || 'Account created. Please confirm your email before logging in.',
      forgotPassword: async (email) => (await api.forgotPassword(email)).message || 'If an account exists for this email, we sent reset instructions.',
      resendConfirmation: async (email) => (await api.resendConfirmation(email)).message || 'If this account is pending verification, we sent a confirmation email.',
      loginWithGoogle: async (idToken) => start(await api.googleLogin(idToken)),
      logout,
      apiUrl,
      setApiUrl,
    }),
    [mode, setMode, api, session, start, logout, apiUrl],
  );

  return <DataSourceContext.Provider value={value}>{children}</DataSourceContext.Provider>;
}

export function useDataSource(): DataSourceValue {
  const ctx = useContext(DataSourceContext);
  if (!ctx) throw new Error('useDataSource must be used inside DataSourceProvider');
  return ctx;
}
