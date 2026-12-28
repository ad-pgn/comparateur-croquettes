/**
 * Facts shown by the legal pages (US-22): publisher, contact, host, retention periods. Kept in one place so that a
 * change (a new contact address, the host chosen with the deployment) touches one file.
 */

/** Publisher of the site and controller of the personal data (article 13 of the GDPR). */
export const PUBLISHER = 'Adrian Pogneau';

/** Year the site was created: the year of the copyright notice, which does not change every year. */
export const COPYRIGHT_YEAR = 2026;

/** Address for every question, the requests about personal data and the reports of errors. */
export const CONTACT_EMAIL = 'contact.comparateur.croquettes@protonmail.com';

/**
 * Host of the site in production, set with the deployment (milestone M8), before the site goes online:
 * `{ name, address, phone, website }`. `null` until then: the pages say that it will be given.
 *
 * @type {{ name: string, address: string, phone: string, website: string } | null}
 */
export const HOSTING = null;

/**
 * Service that sends the emails of the site (password reset) in production, set with the deployment (M8):
 * `{ name, country }`. `null` until then.
 *
 * @type {{ name: string, country: string } | null}
 */
export const EMAIL_SERVICE = null;

/** Date of the last change of the privacy policy, to change with its content. */
export const PRIVACY_POLICY_UPDATED = '2026-12-22';

/** Retention periods, the same as in the API (`SESSION_TTL_HOURS`, `RESET_TOKEN_VALIDITY_MINUTES`, issue #134). */
export const SESSION_HOURS = 24;
export const RESET_LINK_MINUTES = 60;
export const INACTIVITY_YEARS = 3;

/** Address of the complaints page of the CNIL. */
export const CNIL_COMPLAINT_URL = 'https://www.cnil.fr/fr/plaintes';

/** Open Pet Food Facts and its licence (RG-08, docs/data-import.md, section 9). */
export const OPFF_URL = 'https://world.openpetfoodfacts.org';
export const ODBL_URL = 'https://opendatacommons.org/licenses/odbl/1-0/';

/**
 * Copyright notice of the footer: « © 2026 Adrian Pogneau ». Not required (French copyright exists from the creation
 * of the work, article L111-1 of the Intellectual Property Code), but usual. It covers the site itself, not the
 * product data, credited on the data sources page.
 */
export function copyrightNotice() {
  return `©\u00a0${COPYRIGHT_YEAR} ${PUBLISHER}`;
}

const longDate = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

/**
 * Date written in full: « 22 décembre 2026 », « 1er janvier 2027 » (French ordinal for the first day).
 *
 * @param {string} isoDate `YYYY-MM-DD`
 */
export function legalDate(isoDate) {
  return longDate.format(new Date(`${isoDate}T00:00:00Z`)).replace(/^1 /, '1er ');
}
