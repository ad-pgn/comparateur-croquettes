'use client';

import { usePathname } from 'next/navigation';
import Container from '@/components/layout/Container/Container';
import Button from '@/components/ui/Button/Button';
import { compareHref, selectionLabel } from '@/lib/comparison';
import { useComparison } from '@/lib/comparison-store';
import styles from './Comparison.module.scss';

/**
 * Comparison bar (screen E2, annotation 8): at the bottom of the screen while at least one product is selected,
 * with the number of products and the way to the comparator. Not shown on the comparator itself.
 */
export default function ComparisonBar() {
  const { selection } = useComparison();
  const pathname = usePathname();

  if (selection.length === 0 || pathname === '/comparer') {
    return null;
  }
  return (
    <aside className={styles.bar} aria-label="Sélection à comparer">
      <Container className={styles.barInner}>
        <p className={styles.barCount}>{selectionLabel(selection.length)}</p>
        <Button href={compareHref(selection)}>Comparer</Button>
      </Container>
    </aside>
  );
}
