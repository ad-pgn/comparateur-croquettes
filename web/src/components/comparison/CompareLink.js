'use client';

import Link from 'next/link';
import { compareHref } from '@/lib/comparison';
import { useComparison } from '@/lib/comparison-store';

/**
 * « Comparer (n) » link of the header (common element 3): number of products selected, and address of the
 * comparator with these products. Without selection, the comparator explains how to add products.
 *
 * @param {object} props
 * @param {string} props.className
 */
export default function CompareLink({ className }) {
  const { selection } = useComparison();
  return (
    <Link href={compareHref(selection)} className={className}>
      Comparer ({selection.length})
    </Link>
  );
}
