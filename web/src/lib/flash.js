/**
 * Message kept from one page to the next of the application (e.g. « Produit créé. » after the redirection to the
 * product page). It lives in memory only: it is shown once, and disappears when the page is reloaded.
 *
 * The page reads it while rendering (`peekFlash`), then clears it once displayed (`clearFlash`, in an effect):
 * reading and clearing at once would lose it when React renders twice in development.
 */

let pending = '';

/** @param {string} message */
export function setFlash(message) {
  pending = message;
}

/** The message waiting, without removing it. */
export function peekFlash() {
  return pending;
}

/** Removes the message once it is displayed. */
export function clearFlash() {
  pending = '';
}
