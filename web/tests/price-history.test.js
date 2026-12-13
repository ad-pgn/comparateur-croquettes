import { describe, expect, it } from 'vitest';
import {
  axisPrice,
  chartLayout,
  historyFormats,
  historyRows,
  historySeries,
  keyboardOrder,
  pointLabel,
  priceScale,
  recordDates,
} from '../src/lib/price-history';

const ZOOPLUS = { id: 3, name: 'Zooplus' };
const ANIMALIS = { id: 5, name: 'Animalis' };

/** History of a 15 kg bag as the API gives it: oldest first. */
const HISTORY = [
  { recordedOn: '2026-04-02', seller: ZOOPLUS, price: 64.99, priceType: 'retailer', pricePerKg: 4.33 },
  { recordedOn: '2026-08-01', seller: ZOOPLUS, price: 68.99, priceType: 'retailer', pricePerKg: 4.6 },
  { recordedOn: '2026-12-01', seller: ANIMALIS, price: 66.99, priceType: 'direct', pricePerKg: 4.47 },
  { recordedOn: '2026-12-01', seller: ZOOPLUS, price: 69.99, priceType: 'retailer', pricePerKg: 4.67 },
];

describe('Price history of the product page (US-C3)', () => {
  it('keeps the package sizes having records, and counts the dates of the records', () => {
    const formats = historyFormats([
      { netWeightG: 4000, history: [] },
      { netWeightG: 15000, history: HISTORY },
    ]);

    expect(formats).toEqual([{ key: '15000', label: 'Sac de 15 kg', history: HISTORY }]);
    expect(recordDates(HISTORY)).toBe(3);
    // A single date: no chart, only the table.
    expect(recordDates(HISTORY.slice(2))).toBe(1);
  });

  it('makes one series per seller, by name, each with its colour and marker', () => {
    const series = historySeries(HISTORY);

    expect(series.map((item) => [item.name, item.records.length, item.marker])).toEqual([
      ['Animalis', 1, 'circle'],
      ['Zooplus', 3, 'square'],
    ]);
    expect(series[0].color).not.toBe(series[1].color);
  });

  it('starts the price axis at zero, with round graduations (RG-12)', () => {
    expect(priceScale(69.99)).toEqual({ max: 80, ticks: [0, 20, 40, 60, 80] });
    expect(priceScale(28.49)).toEqual({ max: 30, ticks: [0, 10, 20, 30] });
    expect(priceScale(8.5)).toEqual({ max: 10, ticks: [0, 2.5, 5, 7.5, 10] });
    expect([0, 20, 7.5].map(axisPrice)).toEqual(['0\u00a0€', '20\u00a0€', '7,50\u00a0€']);
  });

  it('places the points in the chart: time from left to right, price from the bottom', () => {
    const box = { width: 600, height: 260, top: 20, right: 20, bottom: 40, left: 80 };

    const layout = chartLayout(historySeries(HISTORY), box, 3);

    const zooplus = layout.series[1].points;
    // First record on the left edge of the plot, latest on the right edge.
    expect(zooplus[0].x).toBe(80);
    expect(zooplus[2].x).toBe(580);
    // 64,99 € out of 80 € on a plot of 200 px from y = 20: 200 - 162.475 + 20.
    expect(zooplus[0].y).toBeCloseTo(57.525, 3);
    expect(layout.priceTicks[0]).toEqual({ value: 0, label: '0\u00a0€', y: 220 });
    // The dates are evenly spaced: the middle one is not the date of a record.
    expect(layout.dateTicks.map((tick) => tick.label)).toEqual(['02/04/2026', '02/08/2026', '01/12/2026']);
    expect(layout.plot).toEqual({ left: 80, right: 580, top: 20, bottom: 220 });
  });

  it('goes through the points by date with the keyboard, then by seller as in the legend', () => {
    const layout = chartLayout(historySeries(HISTORY), {
      width: 600,
      height: 260,
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
    });

    // Series 0 is Animalis (1 point), series 1 Zooplus (3 points).
    expect(keyboardOrder(layout.series)).toEqual(['1-0', '1-1', '0-0', '1-2']);
  });

  it('names each point for screen readers, and lists the records the most recent first', () => {
    expect(pointLabel(HISTORY[0])).toBe('Zooplus, 02/04/2026 : 64,99 €, soit 4,33 €/kg');
    expect(pointLabel(HISTORY[2])).toBe('Animalis (vente directe de la marque), 01/12/2026 : 66,99 €, soit 4,47 €/kg');

    const rows = historyRows(HISTORY);
    expect(rows.map((row) => [row.date, row.seller, row.price])).toEqual([
      ['01/12/2026', 'Zooplus', '69,99 €'],
      ['01/12/2026', 'Animalis', '66,99 €'],
      ['01/08/2026', 'Zooplus', '68,99 €'],
      ['02/04/2026', 'Zooplus', '64,99 €'],
    ]);
    expect(rows[1].priceType).toBe('Vente directe de la marque');
    expect(new Set(rows.map((row) => row.key)).size).toBe(4);
  });
});
