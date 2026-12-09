/**
 * Calculations on prices (RG-05, RG-06). Pure functions: no database, no clock; they are unit tested.
 */

/** A price record older than this number of days is to be updated (RG-06). */
export const OUTDATED_AFTER_DAYS = 90;

/**
 * Price per kilogram: price ÷ net weight in kg, rounded to the cent (RG-05). Never typed: always calculated.
 * The calculation is done in cents, so that a price such as 59.90 is not distorted by binary decimals.
 *
 * @param {number} price Price in euros, with 2 decimals at most.
 * @param {number} netWeightG Net weight of the package size, in grams.
 * @returns {number} e.g. 59.90 € for 12,000 g → 4.99
 */
export function pricePerKg(price, netWeightG) {
  const cents = Math.round(price * 100);
  return Math.round((cents * 1000) / netWeightG) / 100;
}

/**
 * Number of whole days between two dates `YYYY-MM-DD`.
 *
 * @param {string} from
 * @param {string} to
 */
export function daysBetween(from, to) {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

/**
 * Tells whether a price record is to be updated: recorded more than 90 days ago (RG-06).
 *
 * @param {string} recordedOn `YYYY-MM-DD`
 * @param {string} today `YYYY-MM-DD`
 */
export function isOutdated(recordedOn, today) {
  return daysBetween(recordedOn, today) > OUTDATED_AFTER_DAYS;
}

/**
 * Date `YYYY-MM-DD` that limits the records still up to date: a record dated before it is outdated.
 *
 * @param {string} today `YYYY-MM-DD`
 */
export function outdatedBefore(today) {
  const limit = new Date(Date.parse(`${today}T00:00:00Z`) - OUTDATED_AFTER_DAYS * 86_400_000);
  return limit.toISOString().slice(0, 10);
}

/**
 * Today in France, as `YYYY-MM-DD`: the dates of the records are French dates.
 *
 * @param {Date} [now]
 */
export function todayInFrance(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(now);
}
