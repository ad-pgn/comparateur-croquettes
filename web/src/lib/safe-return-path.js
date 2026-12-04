/** Fictitious origin used only to analyse a path; never contacted. */
const BASE = 'https://chemin-interne.invalid';

/** Pages that make no sense as a destination after login. */
const EXCLUDED_PATHS = new Set(['/connexion', '/inscription']);

/**
 * Returns the page to go to after login (US-10), or `fallback` when the requested page is not a path
 * of the site. Protection against open redirects: `?retour=https://other-site.example` or
 * `?retour=//other-site.example` must never send the member to another site.
 *
 * @param {string | null | undefined} value Value of the `retour` parameter, already decoded.
 * @param {string} [fallback] Page used by default: the member area.
 * @returns {string} A path of the site, e.g. `/croquettes?bodySize=4`.
 */
export function safeReturnPath(value, fallback = '/mon-compte') {
  // A single leading slash; no backslash, space or control character (browsers ignore some of them,
  // which could turn "/\t/site.example" into "//site.example").
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//') || /[\\\s\p{Cc}]/u.test(value)) {
    return fallback;
  }

  let url;
  try {
    url = new URL(value, BASE);
  } catch {
    return fallback;
  }
  if (url.origin !== BASE || EXCLUDED_PATHS.has(url.pathname)) {
    return fallback;
  }
  return `${url.pathname}${url.search}${url.hash}`;
}

/**
 * Address of the login page that brings the visitor back to the current page afterwards.
 *
 * @param {string} currentPath Path and query string of the current page.
 * @returns {string}
 */
export function loginPath(currentPath) {
  const target = safeReturnPath(currentPath, '');
  return target && target !== '/' ? `/connexion?retour=${encodeURIComponent(target)}` : '/connexion';
}
