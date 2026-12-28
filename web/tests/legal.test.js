import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CONTACT_EMAIL, copyrightNotice, legalDate, PRIVACY_POLICY_UPDATED } from '../src/lib/legal.js';

/** Links of the footer (`components/layout/Footer/Footer.js`), on every public page. */
const FOOTER_PAGES = ['/mentions-legales', '/confidentialite', '/sources-des-donnees'];

describe('Legal pages (US-22)', () => {
  it('has a page for each link of the footer and for the link of the registration form', () => {
    for (const path of FOOTER_PAGES) {
      expect(existsSync(new URL(`../src/app/(site)${path}/page.js`, import.meta.url)), path).toBe(true);
    }
  });

  it('writes the date of the privacy policy in full', () => {
    expect(legalDate('2026-12-22')).toBe('22 décembre 2026');
    expect(legalDate('2027-01-01')).toBe('1er janvier 2027');
    expect(legalDate('2027-01-11')).toBe('11 janvier 2027');
    expect(PRIVACY_POLICY_UPDATED).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('gives the copyright notice of the footer, with the year the site was created (issue #137)', () => {
    // Non-breaking space: « © » and the year stay on the same line.
    expect(copyrightNotice()).toBe('©\u00a02026 Adrian Pogneau');
  });

  it('gives an address dedicated to the project as contact', () => {
    expect(CONTACT_EMAIL).toMatch(/^[^@\s]+@[^@\s]+\.[a-z]+$/);
  });
});
