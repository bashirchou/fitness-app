import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { createHttpApi } from './httpApi';
import { Api, Session } from './types';

type DataSourceValue = {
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
  notify: (message: string, type?: 'success' | 'error') => void;
};

const DataSourceContext = createContext<DataSourceValue | null>(null);

const DEFAULT_API_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:8080';

export function DataSourceProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [apiUrl, setApiUrl] = useState(DEFAULT_API_URL);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const tokenRef = useRef<string | null>(null);
  const urlRef = useRef(apiUrl);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  urlRef.current = apiUrl;

  const httpApi = useMemo(() => createHttpApi(() => urlRef.current, () => tokenRef.current), []);
  const api = httpApi;

  const start = useCallback((s: Session) => {
    tokenRef.current = s.token;
    setSession(s);
  }, []);

  const logout = useCallback(() => {
    tokenRef.current = null;
    setSession(null);
  }, []);

  const notify = useCallback((message: string, type: 'success' | 'error' = 'success') => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ message, type });
    toastTimer.current = setTimeout(() => setToast(null), 3200);
  }, []);

  const value = useMemo<DataSourceValue>(
    () => ({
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
      notify,
    }),
    [api, session, start, logout, apiUrl, notify],
  );

  return (
    <DataSourceContext.Provider value={value}>
      {children}
      {toast ? <View pointerEvents="none" style={[styles.toast, toast.type === 'error' && styles.toastError]}>
        <Text style={styles.toastText}>{toast.message}</Text>
      </View> : null}
    </DataSourceContext.Provider>
  );
}

export function useDataSource(): DataSourceValue {
  const ctx = useContext(DataSourceContext);
  if (!ctx) throw new Error('useDataSource must be used inside DataSourceProvider');
  return ctx;
}

const styles = StyleSheet.create({
  toast: {
    position: 'absolute',
    top: 50,
    left: 0,
    right: 0,
    padding: 16,
    borderRadius: 8,
    margin: 16,
    elevation: 2,
    backgroundColor: '#262626',
  },
  toastText: {
    color: 'white',
    textAlign: 'center',
  },
  toastError: {
    backgroundColor: 'red',
  },
});
