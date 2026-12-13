import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authService } from '../services/authService';
import { tokenStorage } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadUser = useCallback(async () => {
    const token = tokenStorage.getAccess();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const me = await authService.getMe();
      setUser(me);
    } catch {
      tokenStorage.clear();
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUser();
    const handleExpired = () => {
      tokenStorage.clear();
      setUser(null);
    };
    window.addEventListener('spendwise:auth-expired', handleExpired);
    return () => window.removeEventListener('spendwise:auth-expired', handleExpired);
  }, [loadUser]);

  const login = async (credentials) => {
    const data = await authService.login(credentials);
    tokenStorage.setTokens(data.access, data.refresh);
    setUser(data.user);
    return data.user;
  };

  const register = async (payload) => {
    const data = await authService.register(payload);
    tokenStorage.setTokens(data.access, data.refresh);
    setUser(data.user);
    return data.user;
  };

  const logout = async () => {
    const refresh = tokenStorage.getRefresh();
    try {
      if (refresh) {
        await authService.logout(refresh);
      }
    } catch {
      // Clear local session regardless of server response
    } finally {
      tokenStorage.clear();
      setUser(null);
    }
  };

  const updateUser = async (payload) => {
    const updated = await authService.updateMe(payload);
    setUser(updated);
    return updated;
  };

  const currency = user?.profile?.default_currency || 'USD';

  return (
    <AuthContext.Provider
      value={{
        user,
        currency,
        loading,
        isAuthenticated: Boolean(user),
        login,
        register,
        logout,
        updateUser,
        refreshUser: loadUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
