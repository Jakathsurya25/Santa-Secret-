import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  apiRequest,
  getStoredToken,
  setStoredToken,
  getStoredAccessToken,
  setStoredAccessToken,
  setUnauthorizedHandler,
} from '../api/client.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [authProvider, setAuthProvider] = useState('local');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setUser(null);
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  const loadSession = useCallback(async () => {
    const token = getStoredToken();
    try {
      const cfg = await apiRequest('/auth/config', { token: null });
      if (cfg.authProvider) setAuthProvider(cfg.authProvider);
    } catch {
      // ignore if server is briefly unavailable
    }

    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }

    try {
      const data = await apiRequest('/auth/me', { token });
      setUser(data.user);
      if (data.authProvider) setAuthProvider(data.authProvider);
    } catch {
      setStoredToken(null);
      setStoredAccessToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSession();
  }, [loadSession]);

  const login = async (email, password) => {
    const data = await apiRequest('/auth/login', {
      method: 'POST',
      body: { email, password },
      token: null,
    });
    if (data.token) {
      setStoredToken(data.token);
      setStoredAccessToken(data.accessToken || null);
      setUser(data.user);
    }
    return data;
  };

  const register = async (name, email, password) => {
    const data = await apiRequest('/auth/register', {
      method: 'POST',
      body: { name, email, password },
      token: null,
    });
    if (data.token) {
      setStoredToken(data.token);
      setStoredAccessToken(data.accessToken || null);
      setUser(data.user);
    }
    return data;
  };

  const confirmEmail = async (email, code) => {
    return apiRequest('/auth/confirm', {
      method: 'POST',
      body: { email, code },
      token: null,
    });
  };

  const resendVerificationCode = async (email) => {
    return apiRequest('/auth/resend-code', {
      method: 'POST',
      body: { email },
      token: null,
    });
  };

  const logout = async () => {
    const accessToken = getStoredAccessToken();
    try {
      await apiRequest('/auth/logout', {
        method: 'POST',
        body: accessToken ? { accessToken } : {},
        token: null,
      });
    } catch {
      // still clear local session
    }
    setStoredToken(null);
    setStoredAccessToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        authProvider,
        loading,
        login,
        register,
        confirmEmail,
        resendVerificationCode,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
