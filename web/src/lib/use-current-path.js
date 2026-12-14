'use client';

import { usePathname, useSearchParams } from 'next/navigation';

/**
 * Address of the page shown, path and query string (`/comparer?produits=12,15`), as Next.js knows it.
 *
 * Not `window.location` while rendering: after a navigation inside the site, the new page is rendered before the
 * browser address changes, so `window.location` still gives the previous page (the login link of the comparator
 * brought the visitor back to the search).
 */
export function useCurrentPath() {
  const pathname = usePathname();
  // Commas are allowed as they are in a query string: `produits=12,15` stays readable (not `12%2C15`).
  const query = useSearchParams().toString().replace(/%2C/gi, ',');
  return query ? `${pathname}?${query}` : pathname;
}
