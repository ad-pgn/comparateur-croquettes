'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import Alert from '@/components/ui/Alert/Alert';
import Button from '@/components/ui/Button/Button';
import { favoriteMeta } from '@/lib/favorites';
import { GENERIC_ERROR_MESSAGE } from '@/lib/form-errors';
import { useFavorites } from './FavoritesProvider';
import styles from './Favorites.module.scss';

/**
 * « Mes favoris » of the member area (E6, US-11): each product with its brand, product line and lowest price per
 * kg, and « Retirer des favoris », applied without confirmation (easy to undo, annotation 2). A product archived
 * since it was added is listed as withdrawn, without link (RG-11).
 *
 * @param {object} props
 * @param {string} props.sectionClassName
 */
export default function FavoriteList({ sectionClassName }) {
  const { status, items, remove } = useFavorites();
  const [failed, setFailed] = useState(false);
  const titleRef = useRef(null);

  async function handleRemove(id) {
    setFailed(false);
    // The button disappears with the product: the focus goes back to the title of the section.
    titleRef.current?.focus();
    try {
      await remove(id);
    } catch {
      setFailed(true);
    }
  }

  return (
    <section className={sectionClassName} aria-labelledby="mes-favoris">
      <h2 id="mes-favoris" ref={titleRef} tabIndex={-1} className={styles.title}>
        Mes favoris
      </h2>
      {failed && <Alert variant="error">{GENERIC_ERROR_MESSAGE}</Alert>}
      {status === 'error' && <Alert variant="error">{GENERIC_ERROR_MESSAGE}</Alert>}
      {status === 'loading' && <p role="status">Chargement de vos favoris…</p>}
      {status === 'ready' && items.length === 0 && (
        <p>
          Aucun favori pour l’instant. Ajoutez-en avec le bouton « Favori » d’un résultat ou d’une fiche :{' '}
          <Link href="/croquettes">parcourir les croquettes</Link>.
        </p>
      )}
      {status === 'ready' && items.length > 0 && (
        <ul className={styles.list}>
          {items.map((item) => (
            <li key={item.id} className={styles.item}>
              {item.withdrawn ? (
                <p className={styles.name}>{item.name}</p>
              ) : (
                <Link href={`/croquettes/${item.slug}`} className={styles.name}>
                  {item.name}
                </Link>
              )}
              <p className={styles.meta}>{favoriteMeta(item)}</p>
              {item.withdrawn && <p className={styles.withdrawn}>Produit retiré du comparateur</p>}
              <Button variant="secondary" fullWidth onClick={() => handleRemove(item.id)}>
                Retirer des favoris<span className="visually-hidden"> : {item.name}</span>
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
