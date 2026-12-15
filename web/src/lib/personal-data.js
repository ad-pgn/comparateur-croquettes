/**
 * Export of the personal data (US-C5): the file given by `GET /api/me/export`, saved by the browser. Only pure
 * functions: they are unit tested.
 */

/**
 * Name of the file, with the day of the export in France: `mes-donnees-comparateur-croquettes-2026-12-15.json`
 * (the same name as the one given by the API).
 *
 * @param {string} exportedAt ISO date and time of the export.
 */
export function personalDataFileName(exportedAt) {
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date(exportedAt));
  return `mes-donnees-comparateur-croquettes-${day}.json`;
}

/**
 * Text of the file: indented JSON, readable in a text editor as well as by a program.
 *
 * @param {object} document Answer of the API.
 */
export function personalDataText(document) {
  return `${JSON.stringify(document, null, 2)}\n`;
}
