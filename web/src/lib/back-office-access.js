/**
 * What the back office shows, from the state of the session (US-15).
 *
 * This only adapts the display: every back-office request is checked again by the API, which answers 401 or 403
 * (docs/architecture.md, section 4). A member who forces the display of a page still gets no data.
 *
 * @param {import('@/components/auth/AuthProvider').AuthState['status']} status
 * @param {{ role: string } | null} user
 * @param {boolean} wasAuthenticated True when the session was open earlier on this page (logout in progress).
 * @returns {'loading' | 'login' | 'home' | 'error' | 'denied' | 'granted'}
 *   `login`: go to the login page, then come back; `home`: go to the home page after a logout.
 */
export function backOfficeAccess(status, user, wasAuthenticated = false) {
  switch (status) {
    case 'loading':
      return 'loading';
    case 'anonymous':
      return wasAuthenticated ? 'home' : 'login';
    case 'authenticated':
      return user?.role === 'admin' ? 'granted' : 'denied';
    default:
      return 'error';
  }
}
