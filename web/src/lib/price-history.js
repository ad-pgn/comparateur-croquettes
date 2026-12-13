import { formatDay, formatPrice, formatPricePerKg, priceTypeLabel } from './prices';
import { packagingLabel } from './product-page';

/**
 * Price history of a product (US-C3): what the chart and the table show, from the `history` of each package size
 * read from the API (every record, oldest first). Only pure functions: they are unit tested. The chart stays
 * factual (RG-12): the price axis starts at zero, so a small change does not look like a large one.
 */

/** Colour and marker of each seller, in order: the shape tells the sellers apart without the colour. */
export const SERIES_STYLES = [
  { color: '#2f6b5a', marker: 'circle' },
  { color: '#2b5f9e', marker: 'square' },
  { color: '#9a4d00', marker: 'triangle' },
  { color: '#6d4a9c', marker: 'diamond' },
  { color: '#55626a', marker: 'circle' },
];

/**
 * Package sizes having at least one record, from the lightest.
 *
 * @param {{ netWeightG: number, history?: object[] }[]} packagings
 * @returns {{ key: string, label: string, history: object[] }[]}
 */
export function historyFormats(packagings) {
  return packagings
    .filter((packaging) => packaging.history?.length > 0)
    .map((packaging) => ({
      key: String(packaging.netWeightG),
      label: packagingLabel(packaging.netWeightG),
      history: packaging.history,
    }));
}

/** Number of different dates of the records: a chart needs at least two. */
export function recordDates(history) {
  return new Set(history.map((record) => record.recordedOn)).size;
}

/**
 * One series per seller, by name, each with its records oldest first and its colour and marker.
 *
 * @param {{ seller: { id: number, name: string }, recordedOn: string }[]} history Oldest first.
 */
export function historySeries(history) {
  const sellers = new Map();
  for (const record of history) {
    if (!sellers.has(record.seller.id)) {
      sellers.set(record.seller.id, { id: record.seller.id, name: record.seller.name, records: [] });
    }
    sellers.get(record.seller.id).records.push(record);
  }
  return [...sellers.values()]
    .sort((a, b) => a.name.localeCompare(b.name, 'fr'))
    .map((series, index) => ({ ...series, ...SERIES_STYLES[index % SERIES_STYLES.length] }));
}

/**
 * Top of the price axis and its graduations: about 4 steps of 1, 2, 2.5 or 5 times a power of ten, from zero.
 *
 * @param {number} maxPrice Highest price shown.
 * @returns {{ max: number, ticks: number[] }}
 */
export function priceScale(maxPrice) {
  if (!(maxPrice > 0)) {
    return { max: 1, ticks: [0, 1] };
  }
  const rough = maxPrice / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((factor) => factor * power).find((value) => value >= rough);
  const max = Math.ceil(maxPrice / step) * step;
  const ticks = [];
  for (let index = 0; index * step <= max + step / 1000; index += 1) {
    ticks.push(Math.round(index * step * 100) / 100);
  }
  return { max: ticks.at(-1), ticks };
}

const wholeEuros = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });

/** Graduation of the price axis, without cents when it has none: « 0 € », « 20 € », « 2,50 € ». */
export function axisPrice(value) {
  return Number.isInteger(value) ? wholeEuros.format(value) : formatPrice(value);
}

/** Day `YYYY-MM-DD` as a number of days, to place it on the time axis. */
export function dayNumber(day) {
  const [year, month, date] = day.split('-').map(Number);
  return Date.UTC(year, month - 1, date) / 86_400_000;
}

/** Day number back to `YYYY-MM-DD`. */
function dayOf(number) {
  return new Date(Math.round(number) * 86_400_000).toISOString().slice(0, 10);
}

/**
 * Position of every point of the chart, in pixels, the price axis starting at zero.
 *
 * @param {ReturnType<typeof historySeries>} series
 * @param {{ width: number, height: number, top: number, right: number, bottom: number, left: number }} box Size of
 *   the drawing and its margins (room for the graduations).
 * @param {number} dateTicks Number of dates written under the time axis (2 at least: the first and the last).
 */
export function chartLayout(series, box, dateTicks = 3) {
  const records = series.flatMap((item) => item.records);
  const days = records.map((record) => dayNumber(record.recordedOn));
  const first = Math.min(...days);
  const last = Math.max(...days);
  const scale = priceScale(Math.max(...records.map((record) => record.price)));

  const plotWidth = box.width - box.left - box.right;
  const plotHeight = box.height - box.top - box.bottom;
  const x = (day) => box.left + (last === first ? plotWidth / 2 : ((day - first) / (last - first)) * plotWidth);
  const y = (price) => box.top + plotHeight - (price / scale.max) * plotHeight;

  const count = Math.max(2, dateTicks);
  return {
    priceTicks: scale.ticks.map((value) => ({ value, label: axisPrice(value), y: y(value) })),
    dateTicks: Array.from({ length: count }, (_, index) => first + ((last - first) * index) / (count - 1))
      // Several graduations on the same day (records a few days apart) are written once.
      .map((day) => dayOf(day))
      .filter((day, index, all) => all.indexOf(day) === index)
      .map((day) => ({ day, label: formatDay(day), x: x(dayNumber(day)) })),
    series: series.map((item) => ({
      ...item,
      points: item.records.map((record) => ({ ...record, x: x(dayNumber(record.recordedOn)), y: y(record.price) })),
    })),
    plot: { left: box.left, right: box.width - box.right, top: box.top, bottom: box.top + plotHeight },
  };
}

/**
 * Every point in the order of the keyboard (arrows of the chart): by date, then by seller as in the legend.
 *
 * @param {ReturnType<typeof chartLayout>['series']} series
 */
export function keyboardOrder(series) {
  return series
    .flatMap((item, seriesIndex) => item.points.map((point, index) => ({ seriesIndex, index, point })))
    .sort((a, b) => a.point.recordedOn.localeCompare(b.point.recordedOn) || a.seriesIndex - b.seriesIndex)
    .map(({ seriesIndex, index }) => `${seriesIndex}-${index}`);
}

/** What a point says, read by screen readers: « Zooplus, 02/04/2026 : 64,99 €, soit 4,33 €/kg ». */
export function pointLabel(record) {
  const type = record.priceType === 'retailer' ? '' : ` (${priceTypeLabel(record.priceType).toLowerCase()})`;
  return (
    `${record.seller.name}${type}, ${formatDay(record.recordedOn)} : ` +
    `${formatPrice(record.price)}, soit ${formatPricePerKg(record.pricePerKg)}`
  );
}

/**
 * Rows of the table of the records, the most recent first.
 *
 * @param {object[]} history Oldest first.
 */
export function historyRows(history) {
  return history
    .map((record, index) => ({
      key: `${record.recordedOn}-${record.seller.id}-${index}`,
      date: formatDay(record.recordedOn),
      seller: record.seller.name,
      priceType: priceTypeLabel(record.priceType),
      price: formatPrice(record.price),
      pricePerKg: formatPricePerKg(record.pricePerKg),
    }))
    .reverse();
}
