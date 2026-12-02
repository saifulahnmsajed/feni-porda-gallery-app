import React, { createContext, useContext, useEffect, useState } from 'react';
import type { UserProfile } from '@feni/shared';
import { api, getStoredToken, setStoredToken } from '../lib/api';

interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;
  login: (identifier: string, password: string) => Promise<UserProfile>;
  loginDemoPin: (pin: string, role?: string) => Promise<UserProfile>;
  register: (payload: { name: string; phone: string; email?: string; password: string }) => Promise<UserProfile>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setLoading(false);
      return;
    }
    api
      .getMe()
      .then((res) => setUser(res.user))
      .catch(() => {
        setStoredToken(null);
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  async function login(identifier: string, password: string): Promise<UserProfile> {
    const res = await api.loginWithPassword(identifier, password);
    setStoredToken(res.token);
    setUser(res.user);
    return res.user;
  }

  async function loginDemoPin(pin: string, role?: string): Promise<UserProfile> {
    const res = await api.loginWithDemoPin(pin, role);
    setStoredToken(res.token);
    setUser(res.user);
    return res.user;
  }

  async function register(payload: { name: string; phone: string; email?: string; password: string }): Promise<UserProfile> {
    const res = await api.registerCustomer(payload);
    setStoredToken(res.token);
    setUser(res.user);
    return res.user;
  }

  function logout() {
    setStoredToken(null);
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, loginDemoPin, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
