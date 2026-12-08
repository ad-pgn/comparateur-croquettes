import { Suspense } from 'react';
import ReferenceManager from '@/components/back-office/references/ReferenceManager';
import { findReference, REFERENCES } from '@/lib/references';

/** The six lists are known in advance: any other address answers 404. */
export const dynamicParams = false;

/** One page per list, prepared at build time. */
export function generateStaticParams() {
  return REFERENCES.map((reference) => ({ reference: reference.slug }));
}

/** Title of the tab: the name of the list, e.g. « Ingrédients · Back-office ». */
export async function generateMetadata({ params }) {
  const { reference } = await params;
  return { title: findReference(reference).title };
}

/**
 * Reference lists of the back office (US-18): `/back-office/referentiels/ingredients`, `…/additives`…
 * The list depends on the address (`?q=`, `?sort=`, `?page=`), read in the browser.
 */
export default async function ReferencePage({ params }) {
  const { reference } = await params;
  return (
    <Suspense fallback={<p role="status">Chargement…</p>}>
      <ReferenceManager slug={reference} />
    </Suspense>
  );
}
