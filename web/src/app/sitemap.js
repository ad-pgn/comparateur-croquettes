import { searchPublishedProducts } from '@/lib/public-products';
import { sitemapEntries } from '@/lib/indexing';

// Built at each request: the published products change, and the API is not reachable while the image is built.
export const dynamic = 'force-dynamic';

/** Largest page of `GET /api/products` (MAX_PAGE_SIZE of the API). */
const PAGE_SIZE = 50;

/**
 * Every published product, page after page.
 *
 * @returns {Promise<{ slug: string }[]>}
 */
async function allPublishedProducts() {
  const products = [];
  let page = 1;
  let totalPages = 1;
  do {
    const { data, meta } = await searchPublishedProducts([
      ['page', String(page)],
      ['pageSize', String(PAGE_SIZE)],
    ]);
    products.push(...data);
    totalPages = meta.totalPages;
    page += 1;
  } while (page <= totalPages);
  return products;
}

/**
 * sitemap.xml (issue #146): home page, catalogue, legal pages and every published product page.
 *
 * @returns {Promise<import('next').MetadataRoute.Sitemap>}
 */
export default async function sitemap() {
  return sitemapEntries(process.env.SITE_URL ?? 'http://localhost:3000', await allPublishedProducts());
}
