'use client';

import { useSyncExternalStore } from 'react';

const noSubscription = () => () => {};

/**
 * True once the page runs in the browser, false on the server and during the first render: for what only the
 * browser knows (stored selection, address of the page, today's date), without a hydration mismatch.
 */
export function useInBrowser() {
  return useSyncExternalStore(
    noSubscription,
    () => true,
    () => false,
  );
}
