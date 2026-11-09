import { useMemo } from 'react';
import { useAuth } from '../auth/AuthContext';
import { get, post, put, del } from './client';

export function useApi() {
  const { user } = useAuth();
  const token = user?.token;

  return useMemo(
    () => ({
      get<T>(url: string): Promise<T> {
        return get<T>(url, { token });
      },
      post<T>(url: string, body?: unknown): Promise<T> {
        return post<T>(url, body, { token });
      },
      put<T>(url: string, body?: unknown): Promise<T> {
        return put<T>(url, body, { token });
      },
      del<T>(url: string): Promise<T> {
        return del<T>(url, { token });
      },
    }),
    [token],
  );
}
