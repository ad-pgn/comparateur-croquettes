'use client';

import { Download, Link2, Printer } from 'lucide-react';
import { useState } from 'react';
import Button from '@/components/ui/Button/Button';
import { comparisonCsv, exportFileName, todayInFrance } from '@/lib/comparison-export';
import styles from './Comparison.module.scss';

/**
 * Export of a comparison (US-C4): CSV file, print (or PDF from the print window), link copied. Everything happens in
 * the browser: nothing is sent to the server.
 *
 * @param {object} props
 * @param {{ products: object[], constituents: object[] }} props.comparison
 * @param {'asFed' | 'dryMatter'} props.basis Values shown: the file repeats them.
 */
export default function ComparisonExport({ comparison, basis }) {
  const [message, setMessage] = useState('');

  function download() {
    const day = todayInFrance();
    const csv = comparisonCsv(comparison, { basis, url: window.location.href, day });
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = exportFileName(day);
    link.click();
    URL.revokeObjectURL(url);
    setMessage('Fichier CSV téléchargé.');
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setMessage('Lien de la comparaison copié.');
    } catch {
      setMessage('Le lien n’a pas pu être copié : copiez l’adresse de la page.');
    }
  }

  return (
    <section className={styles.export} aria-labelledby="export-title">
      <h2 id="export-title" className={styles.exportTitle}>
        Exporter la comparaison
      </h2>
      <div className={styles.exportActions}>
        <Button variant="secondary" onClick={download}>
          <Download aria-hidden="true" className={styles.icon} />
          Télécharger (CSV)
        </Button>
        <Button variant="secondary" onClick={() => window.print()}>
          <Printer aria-hidden="true" className={styles.icon} />
          Imprimer ou enregistrer en PDF
        </Button>
        <Button variant="secondary" onClick={copyLink}>
          <Link2 aria-hidden="true" className={styles.icon} />
          Copier le lien
        </Button>
      </div>
      <p role="status" className={styles.exportMessage}>
        {message}
      </p>
    </section>
  );
}
