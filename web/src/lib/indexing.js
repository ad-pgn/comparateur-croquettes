/**
 * What search engines may crawl (robots.txt) and the list of public pages (sitemap.xml), issue #146.
 * Pure functions: `app/robots.js` and `app/sitemap.js` give them the address of the site and the products.
 */

/** Public pages without data of their own, in the sitemap. */
export const PUBLIC_PAGES = ['/', '/croquettes', '/mentions-legales', '/confidentialite', '/sources-des-donnees'];

/**
 * Areas never crawled: the API, the member area, the back-office, and the pages for developers and for a new
 * password (the link of an email). They are also marked `noindex` or protected by a session: this file only
 * saves the crawlers useless requests, it protects nothing.
 */
export const PRIVATE_PATHS = ['/api/', '/mon-compte', '/back-office', '/nouveau-mot-de-passe', '/dev/'];

/**
 * Content of robots.txt.
 *
 * @param {string} siteUrl Public origin of the site, e.g. `https://example.org`.
 * @returns {import('next').MetadataRoute.Robots}
 */
export function robotsRules(siteUrl) {
  return {
    rules: { userAgent: '*', allow: '/', disallow: PRIVATE_PATHS },
    sitemap: new URL('/sitemap.xml', siteUrl).href,
  };
}

/**
 * Entries of sitemap.xml: the public pages, then one page per published product. No date of change: the list of
 * products of the API does not give one, and the protocol makes it optional.
 *
 * @param {string} siteUrl Public origin of the site.
 * @param {{ slug: string }[]} products Published products.
 * @returns {import('next').MetadataRoute.Sitemap}
 */
export function sitemapEntries(siteUrl, products) {
  const paths = [...PUBLIC_PAGES, ...products.map((product) => `/croquettes/${encodeURIComponent(product.slug)}`)];
  return paths.map((path) => ({ url: new URL(path, siteUrl).href }));
}
