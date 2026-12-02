import Image from 'next/image';
import Link from 'next/link';
import badge from '@/assets/brand-badge.png';
import styles from './Brand.module.scss';

/**
 * Logo of the header: badge alone on mobile, badge followed by the name from the `sm` breakpoint.
 * The link has an explicit accessible name (docs/visual-identity.md, section 5).
 */
export default function Brand() {
  return (
    <Link href="/" className={styles.brand} aria-label="comparateur-croquettes — accueil">
      {/* Decorative: the link already has an accessible name. */}
      <Image src={badge} alt="" width={48} height={48} className={styles.badge} priority />
      <span className={styles.name} aria-hidden="true">
        comparateur-<span className={styles.highlight}>croquettes</span>
      </span>
    </Link>
  );
}
