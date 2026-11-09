import { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { post } from '../api/client';
import type { LoginResponse } from './types';

const AUTH_KEY = 'authUser';

interface AuthContextValue {
  user: LoginResponse | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  updateUser: (fields: { firstName: string; lastName: string; email: string }) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<LoginResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const stored = sessionStorage.getItem(AUTH_KEY);
    if (stored !== null) {
      try {
        setUser(JSON.parse(stored) as LoginResponse);
      } catch {
        sessionStorage.removeItem(AUTH_KEY);
      }
    }
    setIsLoading(false);
  }, []);

  async function login(email: string, password: string): Promise<void> {
    const response = await post<LoginResponse>('/login', { email, password });
    sessionStorage.setItem(AUTH_KEY, JSON.stringify(response));
    setUser(response);
  }

  function logout(): void {
    sessionStorage.removeItem(AUTH_KEY);
    setUser(null);
  }

  function updateUser(fields: {
    firstName: string;
    lastName: string;
    email: string;
  }): void {
    if (user === null) return;
    const updated: LoginResponse = { ...user, ...fields };
    sessionStorage.setItem(AUTH_KEY, JSON.stringify(updated));
    setUser(updated);
  }

  const value: AuthContextValue = {
    user,
    isAuthenticated: user !== null,
    isLoading,
    login,
    logout,
    updateUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (context === null) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
