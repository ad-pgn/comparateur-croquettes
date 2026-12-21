'use client';

import { LayoutGrid } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { RESULTS_PATH } from '@/lib/search';

/**
 * « Catalogue » link of the header: every published product, without filter. Marked as the current page on the
 * results page, with or without filters.
 *
 * @param {object} props
 * @param {string} props.className
 * @param {string} props.iconClassName
 * @param {string} props.labelClassName Label hidden on a narrow screen, still read by screen readers.
 */
export default function CatalogueLink({ className, iconClassName, labelClassName }) {
  const current = usePathname() === RESULTS_PATH;
  return (
    <Link href={RESULTS_PATH} className={className} aria-current={current ? 'page' : undefined}>
      <LayoutGrid aria-hidden="true" className={iconClassName} />
      <span className={labelClassName}>Catalogue</span>
    </Link>
  );
}
