import { comparisonGroups, DRY_MATTER_NOTE, MARK_LABELS } from './comparison-table';

/**
 * Export of a comparison (US-C4): CSV file and texts of the printed version. Only pure functions: they are unit
 * tested. The file repeats the table shown (as fed or on dry matter), so that it stays sourced and neutral once out
 * of the site (RG-12).
 */

/** Same sentence as the footer of every page (RG-20). */
export const VETERINARY_NOTICE = 'Informations indicatives, qui ne remplacent pas l’avis d’un vétérinaire.';

/** Explanation of the marks, written in full in the file. */
export const MARKS_NOTICE =
  'Repères : valeur la plus haute et valeur la plus basse de chaque ligne, sans jugement de valeur.';

/** Today in France, `YYYY-MM-DD`. */
export function todayInFrance(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(now);
}

/** `YYYY-MM-DD` → « 13/12/2026 ». */
function frenchDay(day) {
  const [year, month, date] = day.split('-');
  return `${date}/${month}/${year}`;
}

/** Name of the file: `comparaison-croquettes-2026-12-13.csv`. */
export function exportFileName(day) {
  return `comparaison-croquettes-${day}.csv`;
}

/** Values shown: as on the label, or on dry matter (US-08). */
export function basisLabel(basis) {
  return basis === 'dryMatter' ? 'Constituants sur matière sèche (RG-07)' : 'Valeurs brutes, déclarées sur l’étiquette';
}

/**
 * One field of the file. Quoted when it holds a separator, a quote or a line break. A text that a spreadsheet would
 * read as a formula (`=`, `+`, `-`, `@` first) is preceded by an apostrophe (OWASP, CSV injection): the names come
 * from the back office, the file must stay harmless.
 */
export function csvField(value) {
  let text = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }
  return /[;"\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** Text of a cell in the file: the value, its mark in words, its second line. */
function cellText(cell) {
  return [
    cell.mark ? `${cell.text} (${MARK_LABELS[cell.mark]})` : cell.text,
    cell.detail,
    cell.outdated ? 'à actualiser' : null,
  ]
    .filter(Boolean)
    .join(' – ');
}

/**
 * CSV file of the comparison, for a French spreadsheet: UTF-8 with its byte order mark (accents), semicolons, lines
 * ending with CRLF. One row per criterion, one column per product, as on the screen.
 *
 * @param {{ products: object[], constituents: object[] }} comparison
 * @param {object} options
 * @param {'asFed' | 'dryMatter'} options.basis Values shown by the switch.
 * @param {string} options.url Address of the comparison.
 * @param {string} options.day Day of the export, `YYYY-MM-DD`.
 */
export function comparisonCsv(comparison, { basis, url, day }) {
  const { products } = comparison;
  const empty = products.map(() => '');
  const rows = [
    ['Comparaison de croquettes', ...empty],
    ['Valeurs', basisLabel(basis), ...empty.slice(1)],
    ['Exportée le', frenchDay(day), ...empty.slice(1)],
    ['Adresse', url, ...empty.slice(1)],
    [],
    ['Critère', ...products.map((product) => product.name)],
    ['Marque et gamme', ...products.map((product) => `${product.brand.name} · ${product.productLine.name}`)],
  ];
  for (const group of comparisonGroups(comparison, basis)) {
    rows.push([group.label, ...empty]);
    for (const row of group.rows) {
      rows.push([row.label, ...row.cells.map(cellText)]);
    }
  }
  // On dry matter, the moisture row is not shown: the note says how the values are calculated, as on the screen.
  rows.push([], [MARKS_NOTICE], ...(basis === 'dryMatter' ? [[DRY_MATTER_NOTE]] : []), [VETERINARY_NOTICE]);
  return `﻿${rows.map((row) => row.map(csvField).join(';')).join('\r\n')}\r\n`;
}

/** Line of the printed version: « Comparaison imprimée le 13/12/2026 depuis https://… ». */
export function printedLine(day, url) {
  return `Comparaison imprimée le ${frenchDay(day)} depuis ${url}`;
}
