import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PRIVATE_PATHS, PUBLIC_PAGES, robotsRules, sitemapEntries } from '../src/lib/indexing.js';

const SITE = 'https://exemple.test';

describe('robots.txt and sitemap.xml (issue #146)', () => {
  it('lets the crawlers read the site, except the private areas, and gives the address of the sitemap', () => {
    expect(robotsRules(SITE)).toEqual({
      rules: { userAgent: '*', allow: '/', disallow: PRIVATE_PATHS },
      sitemap: 'https://exemple.test/sitemap.xml',
    });
    expect(PRIVATE_PATHS).toEqual(expect.arrayContaining(['/api/', '/mon-compte', '/back-office']));
  });

  it('lists the public pages, then each published product', () => {
    const entries = sitemapEntries(SITE, [{ slug: 'marque-adulte-poulet' }, { slug: 'marque-chiot' }]);

    expect(entries).toEqual([
      { url: 'https://exemple.test/' },
      { url: 'https://exemple.test/croquettes' },
      { url: 'https://exemple.test/mentions-legales' },
      { url: 'https://exemple.test/confidentialite' },
      { url: 'https://exemple.test/sources-des-donnees' },
      { url: 'https://exemple.test/croquettes/marque-adulte-poulet' },
      { url: 'https://exemple.test/croquettes/marque-chiot' },
    ]);
  });

  it('only lists pages that exist and are public', () => {
    for (const path of PUBLIC_PAGES.filter((page) => page !== '/')) {
      expect(existsSync(new URL(`../src/app/(site)${path}/page.js`, import.meta.url)), path).toBe(true);
      expect(
        PRIVATE_PATHS.some((privatePath) => path.startsWith(privatePath)),
        path,
      ).toBe(false);
    }
  });
});
