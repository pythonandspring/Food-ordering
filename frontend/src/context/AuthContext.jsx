import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, apiGet, apiPatch, apiPost, getToken, setToken } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (!getToken()) {
      setUser(null);
      setLoading(false);
      return null;
    }
    try {
      const data = await apiGet('/auth/me/');
      setUser(data.user);
      return data.user;
    } catch (error) {
      setToken(null);
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const login = useCallback(async (email, password, role) => {
    const data = await apiPost(
      '/auth/login/',
      { email, password, role },
      { auth: false }
    );
    setToken(data.token);
    setUser(data.user);
    return data.user;
  }, []);

  const register = useCallback(async (role, payload) => {
    const endpoint =
      role === 'restaurant'
        ? '/auth/register/restaurant/'
        : role === 'delivery'
          ? '/auth/register/delivery/'
          : '/auth/register/customer/';
    const data = await apiPost(endpoint, payload, { auth: false });
    setToken(data.token);
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api('/auth/logout/', { method: 'POST' });
    } catch (error) {
      // Ignore network errors on logout.
    }
    setToken(null);
    setUser(null);
  }, []);

  const updateProfile = useCallback(async (payload) => {
    const data = await apiPatch('/auth/me/', payload);
    setUser(data.user);
    return data.user;
  }, []);

  const value = useMemo(
    () => ({ user, loading, login, register, logout, refresh, updateProfile }),
    [user, loading, login, register, logout, refresh, updateProfile]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
