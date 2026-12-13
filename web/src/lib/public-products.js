import { cache } from 'react';
import { ApiError, apiRequest } from './api-client';

/**
 * Reads a published product for its page (US-05), on the Next.js server. `cache` shares one request between the
 * metadata of the page and the page itself.
 *
 * @param {string} slug
 * @returns {Promise<object | null>} `null` when the product does not exist or is not published (404).
 */
export const getPublishedProduct = cache(async (slug) => {
  try {
    const { data } = await apiRequest(`/products/${encodeURIComponent(slug)}`);
    return data;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return null;
    }
    throw error;
  }
});

/**
 * One page of the published products matching a search (US-01, US-04), on the Next.js server.
 *
 * @param {[string, string][]} apiQuery Parameters of `GET /api/products` (see `readSearchParams`).
 * @returns {Promise<{ data: object[], meta: { page: number, pageSize: number, totalItems: number, totalPages: number } }>}
 */
export async function searchPublishedProducts(apiQuery) {
  return apiRequest(`/products?${new URLSearchParams(apiQuery)}`);
}

/**
 * Choices of the filters (US-02), on the Next.js server: life stages, sizes, needs, brands and product lines of
 * published products. Keys are those of the filters (`filters.js`).
 *
 * @returns {Promise<Record<'lifeStage' | 'bodySize' | 'need' | 'brand' | 'productLine', object[]>>}
 */
export const getFilterOptions = cache(async () => {
  const paths = ['/life-stages', '/body-sizes', '/specific-needs', '/brands', '/product-lines'];
  const [lifeStage, bodySize, need, brand, productLine] = await Promise.all(
    paths.map(async (path) => (await apiRequest(path)).data),
  );
  return { lifeStage, bodySize, need, brand, productLine };
});

/**
 * Names of the ingredients and additives excluded in the address (US-03), on the Next.js server.
 *
 * @param {{ excludeIngredient: number[], excludeAdditive: number[] }} filters
 * @returns {Promise<{ excludeIngredient: object[], excludeAdditive: object[] }>}
 */
export async function getExcludedItems(filters) {
  const read = async (path, ids) => (ids.length > 0 ? (await apiRequest(`${path}?ids=${ids.join(',')}`)).data : []);
  const [excludeIngredient, excludeAdditive] = await Promise.all([
    read('/ingredients', filters.excludeIngredient),
    read('/additives', filters.excludeAdditive),
  ]);
  return { excludeIngredient, excludeAdditive };
}

/**
 * Comparison of 2 to 4 published products (US-07), on the Next.js server. Products that are not, or no longer,
 * published are returned in `unavailableIds`.
 *
 * @param {number[]} ids 2 to 4 different ids.
 * @returns {Promise<{ products: object[], constituents: object[], unavailableIds: number[] }>}
 */
export async function getComparison(ids) {
  return (await apiRequest(`/products/compare?ids=${ids.join(',')}`)).data;
}
