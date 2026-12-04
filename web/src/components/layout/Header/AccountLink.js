'use client';

import { CircleUserRound } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { useAuth } from '@/components/auth/AuthProvider';
import { loginPath } from '@/lib/safe-return-path';

/**
 * Account link of the header: « Mon compte » for a logged-in member, « Connexion » otherwise. The login
 * link brings the visitor back to the current page after login (US-10).
 *
 * @param {object} props
 * @param {string} props.className
 * @param {string} props.iconClassName
 */
export default function AccountLink({ className, iconClassName }) {
  const { status } = useAuth();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const query = searchParams.toString();
  const account =
    status === 'authenticated'
      ? { href: '/mon-compte', label: 'Mon compte' }
      : { href: loginPath(query ? `${pathname}?${query}` : pathname), label: 'Connexion' };

  return (
    <Link href={account.href} className={className}>
      <CircleUserRound aria-hidden="true" className={iconClassName} />
      {account.label}
    </Link>
  );
}
