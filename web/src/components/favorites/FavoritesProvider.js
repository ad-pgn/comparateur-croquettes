'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import { apiRequest } from '@/lib/api-client';

/**
 * @typedef {object} FavoritesState
 * @property {'idle' | 'loading' | 'ready' | 'error'} status `idle`: nobody, or an administrator, is logged in.
 * @property {object[]} items Favourites read from `GET /api/me/favorites`.
 * @property {(id: number) => boolean} isFavorite
 * @property {(id: number) => Promise<void>} add
 * @property {(id: number) => Promise<void>} remove
 */

const FavoritesContext = createContext(/** @type {FavoritesState | null} */ (null));

/**
 * Favourites of the member logged in (US-11), shared by the « Favori » buttons and the member area. They are read
 * once after the login, then after each change. The API remains the judge: only once per product (RG-16), only
 * published products.
 *
 * @param {object} props
 * @param {import('react').ReactNode} props.children
 */
export function FavoritesProvider({ children }) {
  const { status: authStatus, user } = useAuth();
  const memberId = authStatus === 'authenticated' && user.role === 'member' ? user.id : null;
  // Favourites of one member: kept with the id of the member, so that a change of session never shows the
  // favourites of the previous one.
  const [loaded, setLoaded] = useState({ memberId: null, status: 'loading', items: [] });
  const [version, setVersion] = useState(0);
  // Changes sent and not yet read back: the buttons and the list follow the click at once.
  const [pending, setPending] = useState({});

  useEffect(() => {
    if (memberId === null) {
      return undefined;
    }
    const controller = new AbortController();
    apiRequest('/me/favorites', { signal: controller.signal })
      .then(({ data }) => {
        setLoaded({ memberId, status: 'ready', items: data });
        setPending({});
      })
      .catch((error) => {
        if (error.name !== 'AbortError') {
          setLoaded({ memberId, status: 'error', items: [] });
        }
      });
    return () => controller.abort();
  }, [memberId, version]);

  /** Sends a change; on failure, the button and the list come back to their previous state. */
  const change = useCallback(async (id, favorite) => {
    setPending((current) => ({ ...current, [id]: favorite }));
    try {
      await apiRequest(`/me/favorites/${id}`, { method: favorite ? 'PUT' : 'DELETE' });
    } catch (error) {
      setPending(({ [id]: _sent, ...others }) => others);
      throw error;
    }
    setVersion((value) => value + 1);
  }, []);

  const add = useCallback((id) => change(id, true), [change]);
  const remove = useCallback((id) => change(id, false), [change]);

  const value = useMemo(() => {
    let status = 'idle';
    let items = [];
    if (memberId !== null) {
      const current = loaded.memberId === memberId;
      status = current ? loaded.status : 'loading';
      items = current ? loaded.items : [];
    }
    const ids = new Set(items.map((item) => item.id));
    return {
      status,
      items: items.filter((item) => pending[item.id] !== false),
      isFavorite: (id) => (id in pending ? pending[id] : ids.has(id)),
      add,
      remove,
    };
  }, [memberId, loaded, pending, add, remove]);

  return <FavoritesContext value={value}>{children}</FavoritesContext>;
}

/**
 * Favourites of the member, from any component placed inside `FavoritesProvider`.
 *
 * @returns {FavoritesState}
 */
export function useFavorites() {
  const context = useContext(FavoritesContext);
  if (!context) {
    throw new Error('useFavorites must be used inside FavoritesProvider');
  }
  return context;
}
