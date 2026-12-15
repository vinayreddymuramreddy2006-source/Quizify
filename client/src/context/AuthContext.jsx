import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api, { clearCachedCsrfToken } from '../services/api.js';

export const AuthContext = createContext(null);

export function AuthProvider({ children, initialUser = null }) {
  const [user, setUser] = useState(initialUser);
  const [initializing, setInitializing] = useState(!initialUser);
  const [loading, setLoading] = useState(false);

  const refreshUser = useCallback(async () => {
    try {
      const { data } = await api.get('/auth/me');
      setUser(data.user || null);
      return data.user || null;
    } catch {
      setUser(null);
      return null;
    } finally {
      setInitializing(false);
    }
  }, []);

  useEffect(() => {
    if (!initialUser) {
      refreshUser();
    }
  }, [initialUser, refreshUser]);

  const login = useCallback(async (credentials) => {
    setLoading(true);
    try {
      const { data } = await api.post('/auth/login', credentials);
      setUser(data.user || null);
      return data;
    } finally {
      setLoading(false);
    }
  }, []);

  const register = useCallback(async (payload) => {
    setLoading(true);
    try {
      const { data } = await api.post('/auth/register', payload);
      setUser(data.user || null);
      return data;
    } finally {
      setLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    setLoading(true);
    try {
      await api.post('/auth/logout');
    } catch {
      // Always clear client session state even if request fails
    } finally {
      clearCachedCsrfToken();
      setUser(null);
      setLoading(false);
    }
  }, []);

  const updateUser = useCallback((updater) => {
    setUser((prev) => (typeof updater === 'function' ? updater(prev) : updater));
  }, []);

  const hasRole = useCallback(
    (roles) => {
      if (!roles || roles.length === 0) return true;
      if (!user?.role) return false;
      const list = (Array.isArray(roles) ? roles : [roles]).map((r) =>
        String(r).toLowerCase()
      );
      return list.includes(String(user.role).toLowerCase());
    },
    [user]
  );

  const value = useMemo(
    () => ({
      user,
      initializing,
      loading,
      isAuthenticated: Boolean(user),
      login,
      register,
      logout,
      refreshUser,
      updateUser,
      hasRole,
    }),
    [user, initializing, loading, login, register, logout, refreshUser, updateUser, hasRole]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
