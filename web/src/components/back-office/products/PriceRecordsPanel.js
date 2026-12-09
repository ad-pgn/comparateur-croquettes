'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import Alert from '@/components/ui/Alert/Alert';
import Button from '@/components/ui/Button/Button';
import ConfirmDialog from '@/components/ui/ConfirmDialog/ConfirmDialog';
import DataTable from '@/components/ui/DataTable/DataTable';
import ErrorSummary from '@/components/ui/ErrorSummary/ErrorSummary';
import Select from '@/components/ui/Select/Select';
import StatusMessage from '@/components/ui/StatusMessage/StatusMessage';
import Tag from '@/components/ui/Tag/Tag';
import TextField from '@/components/ui/TextField/TextField';
import { ApiError, apiRequest } from '@/lib/api-client';
import { GENERIC_ERROR_MESSAGE, NETWORK_ERROR_MESSAGE } from '@/lib/form-errors';
import {
  emptyPriceRecordForm,
  formatDay,
  formatPrice,
  formatPricePerKg,
  formatWeight,
  PRICE_TYPES,
  priceTypeLabel,
  toPriceRecordPayload,
  validatePriceRecordForm,
} from '@/lib/prices';
import styles from './Products.module.scss';

const FIELD_LABELS = {
  packagingId: 'Format',
  sellerId: 'Enseigne',
  price: 'Prix',
  recordedOn: 'Date du relevé',
  url: 'Adresse de la page',
};

/** French message for an error of the API on the record. */
function apiMessage(error) {
  if (error instanceof ApiError && error.code === 'PUBLICATION_REQUIREMENTS_NOT_MET') {
    return 'Ce produit est publié : son dernier relevé de prix ne peut pas être supprimé (RG-10).';
  }
  if (error instanceof ApiError && error.status === 404) {
    return 'Ce relevé a déjà été supprimé.';
  }
  return error instanceof TypeError ? NETWORK_ERROR_MESSAGE : GENERIC_ERROR_MESSAGE;
}

/**
 * Price records of a product (US-19): history of every package size, and the form to record a new price.
 * A new price is a new record: the previous ones are kept. The price per kg (RG-05) and the « à actualiser » flag
 * (RG-06) come from the API.
 *
 * @param {object} props
 * @param {object} props.product Saved product (its package sizes).
 * @param {() => void} props.onChanged A record was added or deleted: the conditions of publication may change.
 */
export default function PriceRecordsPanel({ product, onChanged }) {
  const { markSignedOut } = useAuth();
  const [reload, setReload] = useState(0);
  const [records, setRecords] = useState({ key: null, items: [], error: null });
  const [sellers, setSellers] = useState([]);
  const [values, setValues] = useState(emptyPriceRecordForm);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [submitCount, setSubmitCount] = useState(0);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [deletion, setDeletion] = useState({ record: null, pending: false, error: '' });

  const key = `${product.id}#${reload}`;

  useEffect(() => {
    const controller = new AbortController();
    apiRequest(`/admin/price-records?product=${product.id}&pageSize=50`, { signal: controller.signal })
      .then(({ data }) => setRecords({ key, items: data, error: null }))
      .catch((error) => {
        if (controller.signal.aborted) {
          return;
        }
        if (error instanceof ApiError && error.status === 401) {
          markSignedOut();
          return;
        }
        setRecords({ key, items: [], error: apiMessage(error) });
      });
    return () => controller.abort();
  }, [product.id, key, markSignedOut]);

  useEffect(() => {
    const controller = new AbortController();
    apiRequest('/admin/sellers?pageSize=50', { signal: controller.signal })
      .then(({ data }) => setSellers(data))
      .catch(() => {});
    return () => controller.abort();
  }, []);

  const update = (name, value) => {
    setValues((current) => ({ ...current, [name]: value }));
    setErrors((current) => {
      const others = { ...current };
      delete others[name];
      return others;
    });
  };

  const submit = async (event) => {
    event.preventDefault();
    setSubmitCount((count) => count + 1);
    setFormError(null);
    setMessage('');
    const clientErrors = validatePriceRecordForm(values);
    setErrors(clientErrors);
    if (Object.keys(clientErrors).length > 0) {
      return;
    }
    setSaving(true);
    try {
      const { data } = await apiRequest('/admin/price-records', { method: 'POST', body: toPriceRecordPayload(values) });
      setMessage(
        `Relevé enregistré : ${formatPrice(data.price)} chez ${data.seller.name}, soit ${formatPricePerKg(data.pricePerKg)}.`,
      );
      // The same package size and seller are kept: the next price is often recorded at the same place.
      setValues((current) => ({
        ...emptyPriceRecordForm(),
        packagingId: current.packagingId,
        sellerId: current.sellerId,
      }));
      setReload((count) => count + 1);
      onChanged();
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        markSignedOut();
        return;
      }
      if (error instanceof ApiError && error.errors.length > 0) {
        setErrors(Object.fromEntries(error.errors.map(({ field }) => [field, 'Cette valeur n’est pas valide.'])));
      } else {
        setFormError(apiMessage(error));
      }
    }
    setSaving(false);
  };

  const confirmDeletion = async () => {
    const { record } = deletion;
    setDeletion({ record, pending: true, error: '' });
    try {
      await apiRequest(`/admin/price-records/${record.id}`, { method: 'DELETE' });
      setDeletion({ record: null, pending: false, error: '' });
      setMessage('Relevé supprimé.');
      setReload((count) => count + 1);
      onChanged();
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        markSignedOut();
        return;
      }
      setDeletion({ record, pending: false, error: apiMessage(error) });
    }
  };

  const columns = [
    { key: 'recordedOn', label: 'Date', rowHeader: true, render: (record) => formatDay(record.recordedOn) },
    { key: 'packaging', label: 'Format', render: (record) => formatWeight(record.packaging.netWeightG) },
    { key: 'seller', label: 'Enseigne', render: (record) => record.seller.name },
    { key: 'priceType', label: 'Type', render: (record) => priceTypeLabel(record.priceType) },
    { key: 'price', label: 'Prix', render: (record) => formatPrice(record.price) },
    { key: 'pricePerKg', label: 'Prix au kilo', render: (record) => formatPricePerKg(record.pricePerKg) },
    {
      key: 'state',
      label: 'État',
      render: (record) =>
        record.isOutdated ? <Tag>À actualiser</Tag> : record.isLatest ? <Tag>Actuel</Tag> : <Tag>Historique</Tag>,
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (record) => (
        <span className={styles.tags}>
          <a href={record.url} target="_blank" rel="noopener noreferrer" className={styles.tableLink}>
            Source<span className="visually-hidden"> du relevé du {formatDay(record.recordedOn)} (nouvel onglet)</span>
          </a>
          <button
            type="button"
            className={`${styles.textButton} ${styles.danger}`}
            onClick={() => setDeletion({ record, pending: false, error: '' })}
          >
            Supprimer<span className="visually-hidden"> le relevé du {formatDay(record.recordedOn)}</span>
          </button>
        </span>
      ),
    },
  ];

  const summary = Object.entries(errors).map(([field, text]) => ({
    fieldId: `price-${field}`,
    message: `${FIELD_LABELS[field] ?? field} : ${text}`,
  }));

  return (
    <section className={styles.card} aria-labelledby="section-releves">
      <h2 id="section-releves">Relevés de prix</h2>
      <p className={styles.note}>
        Un nouveau prix s’ajoute aux relevés précédents, qui sont conservés. Le prix au kilo est calculé (RG-05) ; un
        relevé de plus de 90 jours est à actualiser (RG-06).
      </p>
      <StatusMessage>{message}</StatusMessage>

      {records.error ? (
        <Alert variant="error">{records.error}</Alert>
      ) : records.key === null ? (
        <p role="status">Chargement…</p>
      ) : (
        <DataTable
          caption="Relevés de prix du produit"
          captionHidden
          columns={columns}
          rows={records.items}
          emptyMessage="Aucun relevé de prix pour le moment."
        />
      )}

      <h3>Ajouter un relevé</h3>
      {product.packagings.length === 0 ? (
        <p>Ajoutez d’abord un format au produit et enregistrez-le.</p>
      ) : (
        <form className={styles.form} onSubmit={submit} noValidate>
          <ErrorSummary errors={summary} message={formError} submitCount={submitCount} />
          <div className={styles.grid}>
            <Select
              id="price-packagingId"
              label="Format *"
              placeholder="Choisir"
              options={product.packagings.map((packaging) => ({
                value: String(packaging.id),
                label: formatWeight(packaging.netWeightG),
              }))}
              value={values.packagingId}
              error={errors.packagingId}
              help="Un format ajouté au formulaire apparaît ici une fois le produit enregistré."
              onChange={(event) => update('packagingId', event.target.value)}
            />
            <Select
              id="price-sellerId"
              label="Enseigne *"
              placeholder="Choisir"
              options={sellers.map((seller) => ({ value: String(seller.id), label: seller.name }))}
              value={values.sellerId}
              error={errors.sellerId}
              onChange={(event) => update('sellerId', event.target.value)}
            />
            <Select
              id="price-priceType"
              label="Type de prix *"
              options={PRICE_TYPES}
              value={values.priceType}
              onChange={(event) => update('priceType', event.target.value)}
            />
            <TextField
              id="price-price"
              label="Prix TTC (€) *"
              inputMode="decimal"
              autoComplete="off"
              value={values.price}
              error={errors.price}
              help="Prix public standard, sans abonnement ni remise ; en promotion, le prix barré (RG-03)."
              onChange={(event) => update('price', event.target.value)}
            />
            <TextField
              id="price-recordedOn"
              label="Date du relevé *"
              type="date"
              value={values.recordedOn}
              error={errors.recordedOn}
              onChange={(event) => update('recordedOn', event.target.value)}
            />
            <TextField
              id="price-url"
              label="Adresse de la page *"
              type="url"
              autoComplete="off"
              value={values.url}
              error={errors.url}
              onChange={(event) => update('url', event.target.value)}
            />
          </div>
          <div>
            <Button type="submit" loading={saving} loadingLabel="Enregistrement…">
              Enregistrer le relevé
            </Button>
          </div>
        </form>
      )}

      <ConfirmDialog
        open={deletion.record !== null}
        title="Supprimer ce relevé de prix ?"
        confirmLabel="Supprimer"
        loading={deletion.pending}
        loadingLabel="Suppression…"
        error={deletion.error}
        onConfirm={confirmDeletion}
        onCancel={() => setDeletion({ record: null, pending: false, error: '' })}
      >
        <p>À réserver à un relevé saisi par erreur : un nouveau prix s’ajoute, il ne remplace pas l’ancien.</p>
      </ConfirmDialog>
    </section>
  );
}
