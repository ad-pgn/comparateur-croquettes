'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { ApiError, apiRequest } from '@/lib/api-client';

/**
 * @typedef {object} AuthState
 * @property {'loading' | 'authenticated' | 'anonymous' | 'unknown'} status `unknown` when the API cannot be reached.
 * @property {{ id: number, email: string, role: 'member' | 'admin' } | null} user
 * @property {(user: NonNullable<AuthState['user']>) => void} signIn To call after a login or a registration.
 * @property {() => Promise<void>} signOut Closes the session on the API.
 * @property {() => void} markSignedOut Records that the API has already closed the session (password reset).
 */

const AuthContext = createContext(/** @type {AuthState | null} */ (null));

/**
 * Shares the state of the session with the whole interface (header, member area, login page).
 * The API remains the only judge: this state only adapts the display, and every protected request is
 * checked again by the API (docs/architecture.md, section 3).
 *
 * @param {object} props
 * @param {import('react').ReactNode} props.children
 */
export function AuthProvider({ children }) {
  const [state, setState] = useState({ status: 'loading', user: null });

  useEffect(() => {
    const controller = new AbortController();
    apiRequest('/auth/me', { signal: controller.signal })
      .then(({ data }) => setState({ status: 'authenticated', user: data }))
      .catch((error) => {
        if (error.name === 'AbortError') {
          return;
        }
        const anonymous = error instanceof ApiError && error.status === 401;
        setState({ status: anonymous ? 'anonymous' : 'unknown', user: null });
      });
    return () => controller.abort();
  }, []);

  const signIn = useCallback((user) => setState({ status: 'authenticated', user }), []);

  const signOut = useCallback(async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } catch (error) {
      // A session that has already expired: the member is logged out anyway.
      if (!(error instanceof ApiError && error.status === 401)) {
        throw error;
      }
    }
    setState({ status: 'anonymous', user: null });
  }, []);

  const markSignedOut = useCallback(() => setState({ status: 'anonymous', user: null }), []);

  const value = useMemo(() => ({ ...state, signIn, signOut, markSignedOut }), [state, signIn, signOut, markSignedOut]);
  return <AuthContext value={value}>{children}</AuthContext>;
}

/**
 * State of the session, from any component placed inside `AuthProvider`.
 *
 * @returns {AuthState}
 */
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return context;
}
