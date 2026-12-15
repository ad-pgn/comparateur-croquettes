'use client';

import { useId, useState } from 'react';
import Alert from '@/components/ui/Alert/Alert';
import Button from '@/components/ui/Button/Button';
import StatusMessage from '@/components/ui/StatusMessage/StatusMessage';
import { ApiError, apiRequest } from '@/lib/api-client';
import { toFormErrors } from '@/lib/form-errors';
import { personalDataFileName, personalDataText } from '@/lib/personal-data';
import styles from './page.module.scss';

/** Limit of the API: 10 exports per hour (429). */
const LIMIT_MESSAGE =
  'Vous avez téléchargé vos données plusieurs fois en peu de temps. Réessayez dans une heure au plus tard.';

/**
 * « Mes données » of « Mes informations » (E6c, US-C5): download of every piece of data of the account, as a JSON
 * file (right to data portability, article 20 of the GDPR). The file is made from the answer of the API: the browser
 * saves it under the name given with the date, and the page confirms it to everyone, screen readers included.
 */
export default function DataExport() {
  const titleId = useId();
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(null);
  const [error, setError] = useState(null);

  async function download() {
    setLoading(true);
    setDone(null);
    setError(null);
    try {
      const document = await apiRequest('/me/export');
      const fileName = personalDataFileName(document.exportedAt);
      const url = URL.createObjectURL(
        new Blob([personalDataText(document)], { type: 'application/json;charset=utf-8' }),
      );
      const link = window.document.createElement('a');
      link.href = url;
      link.download = fileName;
      link.click();
      URL.revokeObjectURL(url);
      setDone(fileName);
    } catch (apiError) {
      setError(apiError instanceof ApiError && apiError.status === 429 ? LIMIT_MESSAGE : toFormErrors(apiError).form);
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className={styles.card} aria-labelledby={titleId}>
      <StatusMessage>{done ? `Vos données ont été téléchargées dans le fichier ${done}.` : null}</StatusMessage>
      <div className={styles.form}>
        <h2 id={titleId} className={styles.cardTitle}>
          Mes données
        </h2>
        <p>
          Téléchargez une copie de toutes les données liées à votre compte : adresse e-mail, favoris, comparaisons et
          recherches enregistrées. Le fichier est au format JSON, lisible par un autre service.
        </p>
        {error && <Alert variant="error">{error}</Alert>}
        <Button variant="secondary" onClick={download} loading={loading} loadingLabel="Préparation du fichier…">
          Télécharger mes données
        </Button>
      </div>
    </section>
  );
}
