/**
 * Fictitious products of the demonstration page (never shown in production): enough rows to show the sorting and
 * the pagination of the back-office table.
 */
const NAMES = [
  'Adulte grand chien',
  'Adulte grand chien sans céréales',
  'Adulte grand chien digestion',
  'Adulte grand chien au saumon',
  'Adulte petit chien',
  'Adulte petit chien stérilisé',
  'Adulte moyen chien',
  'Adulte moyen chien à l’agneau',
  'Chiot moyen chien',
  'Chiot grand chien',
  'Senior tous gabarits',
  'Senior petit chien',
  'Light tous gabarits',
  'Digestion sensible',
];
const BRANDS = ['Marque A · Essentielle', 'Marque B · Nature', 'Marque C · Sensible'];
const STATUSES = ['Publié', 'Brouillon', 'Archivé'];

export const DEMO_PRODUCTS = NAMES.map((name, index) => ({
  id: index + 1,
  name,
  brand: BRANDS[index % BRANDS.length],
  status: STATUSES[index % STATUSES.length],
  // Dates from 17/10/2026 backwards, one day apart: an order different from the name order.
  updatedAt: new Date(Date.UTC(2026, 9, 17 - ((index * 5) % NAMES.length))).toISOString().slice(0, 10),
}));

export const DEMO_PAGE_SIZE = 4;
export const DEMO_SORTS = ['name', '-name', 'updatedAt', '-updatedAt'];

/**
 * Page of the fictitious products, sorted like the API would (then by id, for a stable order).
 *
 * @param {{ sort?: string, page?: string }} params Parameters of the address, not trusted.
 */
export function demoProductPage({ sort, page }) {
  const validSort = DEMO_SORTS.includes(sort) ? sort : 'name';
  const field = validSort.replace('-', '');
  const direction = validSort.startsWith('-') ? -1 : 1;
  const sorted = [...DEMO_PRODUCTS].sort(
    (a, b) => direction * String(a[field]).localeCompare(String(b[field]), 'fr') || a.id - b.id,
  );

  const totalPages = Math.ceil(sorted.length / DEMO_PAGE_SIZE);
  const pageNumber = Math.min(Math.max(Number.parseInt(page ?? '1', 10) || 1, 1), totalPages);
  const start = (pageNumber - 1) * DEMO_PAGE_SIZE;

  return {
    rows: sorted.slice(start, start + DEMO_PAGE_SIZE),
    sort: validSort,
    page: pageNumber,
    totalPages,
    totalItems: sorted.length,
  };
}
