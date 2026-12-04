import Link from 'next/link';
import styles from './Breadcrumb.module.scss';

/**
 * Breadcrumb trail: links to the parent pages, the current page last (`aria-current="page"`).
 *
 * @param {object} props
 * @param {{ href?: string, label: string }[]} props.items From the home page to the current page.
 */
export default function Breadcrumb({ items }) {
  return (
    <nav aria-label="Fil d’Ariane" className={styles.breadcrumb}>
      <ol className={styles.list}>
        {items.map((item, index) => {
          const isCurrent = index === items.length - 1;
          return (
            <li key={item.label} className={styles.item}>
              {isCurrent ? <span aria-current="page">{item.label}</span> : <Link href={item.href}>{item.label}</Link>}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
