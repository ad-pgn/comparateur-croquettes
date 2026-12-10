'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import Alert from '@/components/ui/Alert/Alert';
import Button from '@/components/ui/Button/Button';
import StatusMessage from '@/components/ui/StatusMessage/StatusMessage';
import TextField from '@/components/ui/TextField/TextField';
import { ApiError, apiRequest } from '@/lib/api-client';
import { GENERIC_ERROR_MESSAGE, NETWORK_ERROR_MESSAGE } from '@/lib/form-errors';
import { barcodeError, importErrors } from '@/lib/imports';
import PageHeader from '../PageHeader/PageHeader';
import productStyles from '../products/Products.module.scss';
import ImportDetails from './ImportDetails';
import styles from './Imports.module.scss';

/**
 * Import by barcode (screen E9, US-20). The barcode is checked before any request; the API looks it up on Open Pet
 * Food Facts and stores the raw response. The administrator then opens the product form filled with these data, or
 * rejects the import.
 */
export default function BarcodeImport() {
  const { markSignedOut } = useAuth();
  const [barcode, setBarcode] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [formError, setFormError] = useState(null);
  const [searching, setSearching] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [imported, setImported] = useState(null);
  const [message, setMessage] = useState('');
  const inputRef = useRef(null);
  const resultRef = useRef(null);

  // Once a product is found, the focus goes to its title: screen reader users hear the result.
  useEffect(() => {
    if (imported) {
      resultRef.current?.focus();
    }
  }, [imported]);

  const isSessionEnd = (error) => {
    if (error instanceof ApiError && error.status === 401) {
      markSignedOut();
      return true;
    }
    return false;
  };

  const search = async (event) => {
    event.preventDefault();
    setMessage('');
    setFormError(null);
    const error = barcodeError(barcode);
    setFieldError(error ?? '');
    if (error) {
      inputRef.current?.focus();
      return;
    }

    setSearching(true);
    setImported(null);
    try {
      const { data } = await apiRequest('/admin/imports', { method: 'POST', body: { barcode: barcode.trim() } });
      setImported(data);
    } catch (requestError) {
      if (isSessionEnd(requestError)) {
        return;
      }
      const result = importErrors(requestError);
      setFieldError(result.fields.barcode ?? '');
      setFormError(result.form);
      if (result.fields.barcode) {
        inputRef.current?.focus();
      }
    }
    setSearching(false);
  };

  const reject = async () => {
    setRejecting(true);
    setFormError(null);
    try {
      await apiRequest(`/admin/imports/${imported.id}`, { method: 'PATCH', body: { status: 'rejected' } });
      setMessage(`Import du code-barres ${imported.barcode} rejeté : aucun produit n’a été créé.`);
      setImported(null);
      setBarcode('');
      inputRef.current?.focus();
    } catch (requestError) {
      if (isSessionEnd(requestError)) {
        return;
      }
      if (requestError instanceof ApiError && requestError.code === 'IMPORT_NOT_PENDING') {
        setFormError('Cet import a déjà été enregistré ou rejeté entre-temps.');
      } else {
        setFormError(requestError instanceof TypeError ? NETWORK_ERROR_MESSAGE : GENERIC_ERROR_MESSAGE);
      }
    }
    setRejecting(false);
  };

  return (
    <div className={productStyles.page}>
      <PageHeader title="Importer par code-barres" />
      <p>
        Les données proviennent d’Open Pet Food Facts, une base collaborative. Elles doivent être vérifiées sur la
        source officielle avant toute publication.
      </p>
      <StatusMessage>{message}</StatusMessage>
      {formError && <Alert variant="error">{formError}</Alert>}

      <form className={styles.search} onSubmit={search} noValidate aria-label="Rechercher un code-barres">
        <TextField
          ref={inputRef}
          label="Code-barres (EAN) *"
          help="8 à 14 chiffres."
          name="barcode"
          inputMode="numeric"
          autoComplete="off"
          required
          value={barcode}
          error={fieldError}
          onChange={(event) => {
            setBarcode(event.target.value);
            setFieldError('');
          }}
        />
        <div className={styles.searchButton}>
          <Button type="submit" loading={searching} loadingLabel="Recherche…">
            Rechercher
          </Button>
        </div>
      </form>
      <p className={productStyles.note}>
        Produit inconnu d’Open Pet Food Facts ?{' '}
        <Link href="/back-office/produits/nouveau">Créer le produit à partir de son étiquette</Link>.
      </p>

      {imported && (
        <>
          <ImportDetails imported={imported} headingRef={resultRef} />
          <div className={styles.actions}>
            <Button variant="secondary" onClick={reject} loading={rejecting} loadingLabel="Rejet…">
              Rejeter cet import
            </Button>
            <Button href={`/back-office/imports/${imported.id}`}>Créer le produit à partir de ces données</Button>
          </div>
        </>
      )}
    </div>
  );
}
