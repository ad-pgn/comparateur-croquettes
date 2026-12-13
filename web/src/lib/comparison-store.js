'use client';

import { useCallback, useSyncExternalStore } from 'react';
import { addProduct, parseSelection, removeProduct, sameSelection } from './comparison';

/**
 * Selection of products to compare (US-06), kept in the `localStorage` of the browser: it stays while the visitor
 * moves from page to page, after a reload, and in the other tabs. Only the products chosen by the visitor are kept,
 * nothing is sent to the server: storage strictly needed for the service asked for, without consent to collect.
 *
 * The components read it with `useComparison()` (`useSyncExternalStore`): the server and the first render of the
 * browser see an empty selection, then the stored one.
 */

const KEY = 'comparateur-croquettes:comparaison';

/** @type {Set<() => void>} */
const listeners = new Set();

/** Last selection read, kept so that every render gets the same array while nothing changes. */
let cache = { raw: undefined, selection: [] };

/** Server render and first render of the browser: no selection. */
const EMPTY = [];

/** Stored text; `null` if the storage cannot be read (blocked by the browser). */
function readRaw() {
  try {
    return window.localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

function getSnapshot() {
  const raw = readRaw();
  if (raw !== cache.raw) {
    cache = { raw, selection: parseSelection(raw) };
  }
  return cache.selection;
}

function getServerSnapshot() {
  return EMPTY;
}

function notify() {
  for (const listener of listeners) {
    listener();
  }
}

/** A change made in another tab. */
function onStorage(event) {
  if (event.key === KEY || event.key === null) {
    notify();
  }
}

function subscribe(listener) {
  listeners.add(listener);
  if (listeners.size === 1) {
    window.addEventListener('storage', onStorage);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      window.removeEventListener('storage', onStorage);
    }
  };
}

function save(selection) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(selection));
  } catch {
    // Storage blocked or full: the selection keeps its previous state.
  }
  notify();
}

/**
 * Replaces the whole selection: the comparator makes the products of its address the selection (shared link,
 * product no longer available).
 *
 * @param {import('./comparison').SelectedProduct[]} selection
 */
export function replaceSelection(selection) {
  if (!sameSelection(getSnapshot(), selection)) {
    save(selection);
  }
}

/**
 * The selection and its actions.
 *
 * @returns {{
 *   selection: import('./comparison').SelectedProduct[],
 *   add: (product: import('./comparison').SelectedProduct) => boolean,
 *   remove: (id: number) => import('./comparison').SelectedProduct[],
 * }} `add` returns false when the addition is refused (4 products already, RG-13); `remove` returns the new
 *   selection.
 */
export function useComparison() {
  const selection = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  // Read the stored selection again at the time of the click: another tab may have changed it.
  const add = useCallback((product) => {
    const result = addProduct(getSnapshot(), product);
    if (!result.refused) {
      save(result.selection);
    }
    return !result.refused;
  }, []);

  const remove = useCallback((id) => {
    const next = removeProduct(getSnapshot(), id);
    save(next);
    return next;
  }, []);

  return { selection, add, remove };
}
