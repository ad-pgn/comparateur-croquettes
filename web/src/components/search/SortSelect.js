'use client';

import { useRouter } from 'next/navigation';
import Select from '@/components/ui/Select/Select';
import { SORTS, searchHref } from '@/lib/search';

/**
 * Sort of the results (US-04, E2 annotation 2): a native drop-down list; the page changes as soon as a sort is
 * chosen, and the address keeps it (the search stays, the page goes back to 1).
 *
 * @param {object} props
 * @param {string} props.q Current search.
 * @param {string} props.tri Current sort.
 */
export default function SortSelect({ q, tri }) {
  const router = useRouter();
  return (
    <Select
      label="Trier par"
      name="tri"
      value={tri}
      options={SORTS.map(({ value, label }) => ({ value, label }))}
      onChange={(event) => router.push(searchHref({ q, tri }, { tri: event.target.value }))}
    />
  );
}
