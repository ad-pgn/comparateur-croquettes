import { TriangleAlert } from 'lucide-react';
import Link from 'next/link';
import CompareButton from '@/components/comparison/CompareButton';
import FavoriteButton from '@/components/favorites/FavoriteButton';
import Tag from '@/components/ui/Tag/Tag';
import { formatPricePerKg } from '@/lib/prices';
import { bestPriceSource, cardTags } from '@/lib/search';
import styles from './Search.module.scss';

/**
 * Result card (screen E2): name linking to the product page (annotation 5), brand and product line, targets, and
 * the lowest current price per kg with its seller and its date (RG-05, RG-06), and the « Comparer » (US-06) and « Favori » (US-11) buttons.
 *
 * @param {object} props
 * @param {object} props.product Card read from `GET /api/products`.
 */
export default function ProductCard({ product }) {
  const tags = cardTags(product);
  const { bestPrice } = product;

  return (
    <article className={styles.card}>
      <h2 className={styles.cardTitle}>
        <Link href={`/croquettes/${product.slug}`}>{product.name}</Link>
      </h2>
      <p className={styles.muted}>
        {product.brand.name} · {product.productLine.name}
      </p>
      {tags.length > 0 && (
        <ul className={styles.tags} aria-label="Pour quels chiens">
          {tags.map((tag) => (
            <li key={tag}>
              <Tag>{tag}</Tag>
            </li>
          ))}
        </ul>
      )}
      {bestPrice ? (
        <div className={styles.price}>
          <p className={styles.pricePerKg}>
            <span className="visually-hidden">Prix au kilo le plus bas : </span>
            {formatPricePerKg(bestPrice.pricePerKg)}
          </p>
          <p className={styles.meta}>{bestPriceSource(bestPrice)}</p>
          {bestPrice.isOutdated && (
            <p className={styles.outdated}>
              <TriangleAlert aria-hidden="true" className={styles.icon} />À actualiser
            </p>
          )}
        </div>
      ) : (
        <p className={`${styles.price} ${styles.muted}`}>Aucun prix relevé</p>
      )}
      <div className={styles.actions}>
        <CompareButton
          product={{ id: product.id, slug: product.slug, name: product.name, brand: product.brand.name }}
          className={styles.action}
        />
        <FavoriteButton product={{ id: product.id, name: product.name }} className={styles.action} />
      </div>
    </article>
  );
}
