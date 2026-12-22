import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, getToken, setToken, setUnauthorizedHandler } from './api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  // "checking" while a stored token is being verified against the API.
  const [status, setStatus] = useState(getToken() ? 'checking' : 'signedOut');

  const signOut = useCallback(() => {
    setToken('');
    setUser(null);
    setStatus('signedOut');
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(signOut);
    if (!getToken()) return;
    let cancelled = false;
    api
      .me()
      .then((data) => {
        if (cancelled) return;
        setUser(data.user);
        setStatus('signedIn');
      })
      .catch((err) => {
        if (cancelled) return;
        // Keep the token when the server is merely unreachable.
        if (err.status === 401) signOut();
        else setStatus('offline');
      });
    return () => {
      cancelled = true;
    };
  }, [signOut]);

  const startSession = useCallback((data) => {
    setToken(data.token);
    setUser(data.user);
    setStatus('signedIn');
  }, []);

  const value = useMemo(
    () => ({
      user,
      status,
      signIn: async (identifier, password) => startSession(await api.login(identifier, password)),
      register: async (details) => startSession(await api.register(details)),
      signOut,
      setUser,
    }),
    [user, status, startSession, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
