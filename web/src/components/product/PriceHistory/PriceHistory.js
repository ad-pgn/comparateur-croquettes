'use client';

import { useState } from 'react';
import DataTable from '@/components/ui/DataTable/DataTable';
import Select from '@/components/ui/Select/Select';
import { historyFormats, historyRows, recordDates } from '@/lib/price-history';
import HistoryChart from './HistoryChart';
import styles from './PriceHistory.module.scss';

const COLUMNS = [
  { key: 'date', label: 'Date', render: (row) => row.date, rowHeader: true },
  { key: 'seller', label: 'Enseigne', render: (row) => row.seller },
  { key: 'priceType', label: 'Type de prix', render: (row) => row.priceType },
  { key: 'price', label: 'Prix', render: (row) => row.price },
  { key: 'pricePerKg', label: 'Prix au kilo', render: (row) => row.pricePerKg },
];

/** Table of the records of a package size: the text alternative of the chart. */
function HistoryTable({ format }) {
  return (
    <DataTable
      caption={`Relevés de prix du ${format.label.toLowerCase()}, du plus récent au plus ancien`}
      captionHidden
      columns={COLUMNS}
      rows={historyRows(format.history)}
      rowKey={(row) => row.key}
      emptyMessage="Aucun relevé."
    />
  );
}

/**
 * Price history of the product page (US-C3): for the chosen package size, a line chart of the price of the bag at
 * each record, one line per seller, and the table of the records.
 *
 * The page is rendered on the server, so the chart and the table of the first package size are in the HTML sent.
 * Without JavaScript, the list of package sizes cannot change the chart: the tables of the other sizes are then
 * shown in a `<noscript>`.
 *
 * @param {object} props
 * @param {{ netWeightG: number, history: object[] }[]} props.packagings Package sizes of the product, from the API.
 */
export default function PriceHistory({ packagings }) {
  const formats = historyFormats(packagings);
  const [formatKey, setFormatKey] = useState(formats[0]?.key);

  if (formats.length === 0) {
    return null;
  }
  const format = formats.find((item) => item.key === formatKey) ?? formats[0];
  const hasChart = recordDates(format.history) >= 2;

  return (
    <section className={styles.section} aria-labelledby="section-historique">
      <h2 id="section-historique">Historique des prix</h2>

      {formats.length > 1 ? (
        <div className={styles.format}>
          <Select
            label="Format"
            options={formats.map((item) => ({ value: item.key, label: item.label }))}
            value={format.key}
            onChange={(event) => setFormatKey(event.target.value)}
          />
        </div>
      ) : (
        <p className={styles.single}>{format.label}</p>
      )}

      {hasChart ? (
        <>
          {/* A new chart for each package size: the point chosen with the keyboard starts again from the latest. */}
          <HistoryChart key={format.key} format={format} />
          <details className={styles.details}>
            <summary>Voir les relevés en tableau</summary>
            <HistoryTable format={format} />
          </details>
        </>
      ) : (
        <>
          <p className={styles.muted}>Un seul relevé pour ce format pour l’instant.</p>
          <HistoryTable format={format} />
        </>
      )}

      <p className={styles.note}>
        Prix du sac à chaque relevé, sans promotion ni frais de port.
        {hasChart && ' L’axe des prix part de zéro pour ne pas grossir les écarts.'}
      </p>

      {formats.length > 1 && (
        <noscript>
          {formats
            .filter((item) => item.key !== format.key)
            .map((item) => (
              <div key={item.key} className={styles.other}>
                <h3>{item.label}</h3>
                <HistoryTable format={item} />
              </div>
            ))}
        </noscript>
      )}
    </section>
  );
}
