'use client';

import { Heart } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import Button from '@/components/ui/Button/Button';
import { favoriteLoginPath } from '@/lib/favorites';
import { loginPath } from '@/lib/safe-return-path';
import { useFavorites } from './FavoritesProvider';
import styles from './Favorites.module.scss';

/**
 * « Favori » button of a result card or of a product page (US-11). Toggle button: `aria-pressed` tells whether the
 * product is in the favourites; the name stays « Favori … ».
 *
 * - Member: adds or removes the product at once (RG-16: only once, the API decides).
 * - Visitor: goes to the login page, which brings the visitor back here with the product added (E2 annotation 10).
 * - Administrator: no button (an administrator account has no favourites).
 *
 * Returns the button and its message side by side: the parent places them, like « Comparer ».
 *
 * @param {object} props
 * @param {{ id: number, name: string }} props.product
 * @param {string} [props.className] Class of the button.
 */
export default function FavoriteButton({ product, className }) {
  const router = useRouter();
  const { status, user } = useAuth();
  const { isFavorite, add, remove } = useFavorites();
  const [failed, setFailed] = useState(false);

  if (status === 'authenticated' && user.role !== 'member') {
    return null;
  }
  const member = status === 'authenticated';
  const favorite = member && isFavorite(product.id);

  async function handleClick() {
    setFailed(false);
    if (!member) {
      const { pathname, search } = window.location;
      router.push(favoriteLoginPath(loginPath(`${pathname}${search}`), product.id));
      return;
    }
    try {
      await (favorite ? remove(product.id) : add(product.id));
    } catch {
      setFailed(true);
    }
  }

  return (
    <>
      <Button
        variant="secondary"
        className={`${className ?? ''} ${favorite ? styles.pressed : ''}`}
        aria-pressed={member ? favorite : undefined}
        onClick={handleClick}
        disabled={status === 'loading'}
      >
        <Heart aria-hidden="true" className={styles.heart} fill={favorite ? 'currentColor' : 'none'} />
        Favori<span className="visually-hidden"> {product.name}</span>
      </Button>
      <p role="status" className={failed ? styles.failed : 'visually-hidden'}>
        {failed ? 'Le favori n’a pas pu être enregistré. Réessayez.' : ''}
      </p>
    </>
  );
}
