'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import Breadcrumb from '@/components/layout/Breadcrumb/Breadcrumb';
import Alert from '@/components/ui/Alert/Alert';
import Button from '@/components/ui/Button/Button';
import ErrorSummary from '@/components/ui/ErrorSummary/ErrorSummary';
import StatusMessage from '@/components/ui/StatusMessage/StatusMessage';
import Tag from '@/components/ui/Tag/Tag';
import { ApiError, apiRequest } from '@/lib/api-client';
import { clearFlash, peekFlash, setFlash } from '@/lib/flash';
import { GENERIC_ERROR_MESSAGE, NETWORK_ERROR_MESSAGE } from '@/lib/form-errors';
import {
  apiErrorsToForm,
  emptyProductForm,
  fieldId,
  fieldLabel,
  formToPayload,
  productToForm,
  validateProductForm,
} from '@/lib/product-form';
import { publicationGapLabel, statusLabel, verificationLabel } from '@/lib/products';
import ProductForm from './ProductForm';
import PriceRecordsPanel from './PriceRecordsPanel';
import ProductStatusPanel from './ProductStatusPanel';
import styles from './Products.module.scss';

const FORM_ID = 'product-form';
const CONFLICT_MESSAGE =
  'Ce produit a été modifié par un autre administrateur depuis l’ouverture du formulaire (RG-18). Rechargez la fiche pour voir sa version actuelle : vos modifications non enregistrées seront perdues.';

/** French message when the form cannot be loaded. */
function loadErrorMessage(error) {
  if (error instanceof ApiError && (error.status === 404 || error.status === 400)) {
    return 'Ce produit n’existe pas ou a été supprimé.';
  }
  return error instanceof TypeError ? NETWORK_ERROR_MESSAGE : GENERIC_ERROR_MESSAGE;
}

/**
 * Creation or update of a complete product (screen E8, US-17). Loads the choices of the form (and the product),
 * checks the form, sends it in one request, and handles the answers of the API: invalid fields, values already used,
 * and a product modified by another administrator in the meantime (RG-18).
 *
 * @param {object} props
 * @param {string} [props.productId] From the address; none for a new product.
 */
export default function ProductEditor({ productId }) {
  const router = useRouter();
  const { markSignedOut } = useAuth();
  const [state, setState] = useState({ options: null, product: null, error: null });
  const [form, setForm] = useState(null);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [conflict, setConflict] = useState(false);
  const [submitCount, setSubmitCount] = useState(0);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(peekFlash);
  const [dirty, setDirty] = useState(false);
  const [busyStatus, setBusyStatus] = useState(null);
  const [deletion, setDeletion] = useState({ open: false, pending: false, error: '' });
  const conflictRef = useRef(null);

  useEffect(clearFlash, []);

  const handleSessionEnd = useCallback(
    (error) => {
      if (error instanceof ApiError && error.status === 401) {
        markSignedOut();
        return true;
      }
      return false;
    },
    [markSignedOut],
  );

  // Reads the choices of the form and the product, then fills the form; again after « Recharger la fiche ».
  const [loadCount, setLoadCount] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    Promise.all([
      apiRequest('/admin/products/form-options', { signal }),
      productId ? apiRequest(`/admin/products/${productId}`, { signal }) : null,
    ])
      .then(([{ data: options }, productBody]) => {
        const product = productBody?.data ?? null;
        setState({ options, product, error: null });
        setForm(product ? productToForm(product) : emptyProductForm(options));
        setDirty(false);
        setErrors({});
        setFormError(null);
        setConflict(false);
      })
      .catch((error) => {
        if (signal.aborted || handleSessionEnd(error)) {
          return;
        }
        setState({ options: null, product: null, error: loadErrorMessage(error) });
      });
    return () => controller.abort();
  }, [productId, loadCount, handleSessionEnd]);

  useEffect(() => {
    if (conflict) {
      conflictRef.current?.focus();
    }
  }, [conflict]);

  const removeError = useCallback((path) => {
    setErrors((current) => {
      if (!(path in current)) {
        return current;
      }
      const others = { ...current };
      delete others[path];
      return others;
    });
  }, []);

  const submit = async (event) => {
    event.preventDefault();
    setSubmitCount((count) => count + 1);
    setFormError(null);
    setMessage('');

    const clientErrors = validateProductForm(form, state.options);
    setErrors(clientErrors);
    if (Object.keys(clientErrors).length > 0) {
      return;
    }

    setSaving(true);
    try {
      const body = formToPayload(form, state.options);
      const { data } = await apiRequest(productId ? `/admin/products/${productId}` : '/admin/products', {
        method: productId ? 'PUT' : 'POST',
        body,
      });
      if (productId) {
        setState((current) => ({ ...current, product: data }));
        setForm(productToForm(data));
        setDirty(false);
        setMessage(`Produit « ${data.name} » enregistré.`);
      } else {
        setFlash(`Produit « ${data.name} » créé en brouillon.`);
        router.push(`/back-office/produits/${data.id}`);
        return;
      }
    } catch (error) {
      if (handleSessionEnd(error)) {
        return;
      }
      if (error instanceof ApiError && error.code === 'VERSION_CONFLICT') {
        setConflict(true);
      } else if (error instanceof ApiError && error.code === 'PUBLICATION_REQUIREMENTS_NOT_MET') {
        // A published product must stay publishable (RG-10): nothing was saved.
        const gaps = error.errors.map((gap) => publicationGapLabel(gap, state.options).toLowerCase());
        setFormError(
          `Ce produit est publié : l’enregistrement retirerait une condition de publication (${gaps.join(' ; ')}). Rien n’a été enregistré. Dépubliez-le d’abord pour le modifier ainsi.`,
        );
      } else if (error instanceof ApiError && error.errors.length > 0) {
        setErrors(apiErrorsToForm(error.errors, form, state.options));
      } else if (error instanceof ApiError && error.status === 404) {
        setFormError('Ce produit n’existe plus : il a peut-être été supprimé entre-temps.');
      } else {
        setFormError(error instanceof TypeError ? NETWORK_ERROR_MESSAGE : GENERIC_ERROR_MESSAGE);
      }
    }
    setSaving(false);
  };

  /**
   * Reads the saved product again after a change of its price records: its conditions of publication may change.
   * The form is not touched, so unsaved changes are kept (the version does not change).
   */
  const refreshProduct = useCallback(() => {
    apiRequest(`/admin/products/${productId}`)
      .then(({ data }) => setState((current) => ({ ...current, product: data })))
      .catch((error) => handleSessionEnd(error));
  }, [productId, handleSessionEnd]);

  /** Publishes, unpublishes or archives the saved product (US-21). */
  const changeStatus = async (action) => {
    setBusyStatus(action.status);
    setMessage('');
    setFormError(null);
    try {
      const { data } = await apiRequest(`/admin/products/${productId}/status`, {
        method: 'PATCH',
        body: { status: action.status },
      });
      setState((current) => ({ ...current, product: data }));
      // The version increased: the form takes the new one.
      setForm(productToForm(data));
      setDirty(false);
      setMessage(`Produit « ${data.name} » ${action.done}.`);
    } catch (error) {
      if (handleSessionEnd(error)) {
        return;
      }
      if (error instanceof ApiError && error.code === 'PUBLICATION_REQUIREMENTS_NOT_MET') {
        // Another administrator changed the product in the meantime: show the conditions read by the API.
        setState((current) => ({
          ...current,
          product: { ...current.product, publication: { ready: false, missing: error.errors } },
        }));
        setFormError('La publication est refusée : des conditions de publication manquent (RG-10).');
      } else {
        setFormError(error instanceof TypeError ? NETWORK_ERROR_MESSAGE : GENERIC_ERROR_MESSAGE);
      }
    }
    setBusyStatus(null);
  };

  /** Deletes the product after confirmation, then goes back to the list. */
  const deleteProduct = async () => {
    setDeletion({ open: true, pending: true, error: '' });
    try {
      await apiRequest(`/admin/products/${productId}`, { method: 'DELETE' });
      setFlash(`Produit « ${state.product.name} » supprimé.`);
      router.push('/back-office/produits');
    } catch (error) {
      if (handleSessionEnd(error)) {
        return;
      }
      const messages = {
        PRODUCT_IN_USE: 'Ce produit est gardé par des membres (favoris ou comparaisons) : archivez-le plutôt.',
        PRODUCT_PUBLISHED: 'Ce produit est publié : dépubliez-le ou archivez-le avant de le supprimer.',
      };
      const text =
        (error instanceof ApiError && messages[error.code]) ||
        (error instanceof TypeError ? NETWORK_ERROR_MESSAGE : GENERIC_ERROR_MESSAGE);
      setDeletion({ open: true, pending: false, error: text });
    }
  };

  const product = state.product;
  const title = product ? product.name : 'Nouveau produit';
  const breadcrumb = (
    <Breadcrumb
      items={[
        { href: '/back-office/produits', label: 'Produits' },
        { label: product ? 'Modifier un produit' : 'Nouveau produit' },
      ]}
    />
  );

  if (state.error) {
    return (
      <div className={styles.page}>
        {breadcrumb}
        <h1>{productId ? 'Modifier un produit' : 'Nouveau produit'}</h1>
        <Alert variant="error">{state.error}</Alert>
        <p>
          <Link href="/back-office/produits">Revenir à la liste des produits</Link>
        </p>
      </div>
    );
  }
  if (!form) {
    return <p role="status">Chargement…</p>;
  }

  const summary = Object.entries(errors).map(([path, text]) => ({
    fieldId: fieldId(path),
    message: `${fieldLabel(path, state.options)} : ${text}`,
  }));

  const actions = (
    <div className={styles.headerActions}>
      <Button href="/back-office/produits" variant="secondary">
        Annuler
      </Button>
      <Button type="submit" form={FORM_ID} loading={saving} loadingLabel="Enregistrement…">
        Enregistrer
      </Button>
    </div>
  );

  return (
    <div className={styles.page}>
      {breadcrumb}
      <div className={styles.header}>
        <div className={styles.titleBlock}>
          <h1>{title}</h1>
          {product && (
            <span className={styles.tags}>
              <Tag>{statusLabel(product.status)}</Tag>
              <Tag>{verificationLabel(product.verificationStatus)}</Tag>
            </span>
          )}
        </div>
        {actions}
      </div>

      <StatusMessage>{message}</StatusMessage>
      {conflict && (
        <div ref={conflictRef} tabIndex={-1} className={styles.conflict}>
          <Alert variant="error">{CONFLICT_MESSAGE}</Alert>
          <div>
            <Button variant="secondary" onClick={() => setLoadCount((count) => count + 1)}>
              Recharger la fiche
            </Button>
          </div>
        </div>
      )}
      <ErrorSummary errors={summary} message={formError} submitCount={submitCount} />

      {product && (
        <ProductStatusPanel
          product={product}
          options={state.options}
          dirty={dirty}
          busyStatus={busyStatus}
          onChangeStatus={changeStatus}
          deletion={deletion}
          onAskDeletion={() => setDeletion({ open: true, pending: false, error: '' })}
          onConfirmDeletion={deleteProduct}
          onCancelDeletion={() => setDeletion({ open: false, pending: false, error: '' })}
        />
      )}

      <ProductForm
        id={FORM_ID}
        form={form}
        onChange={(update) => {
          setDirty(true);
          setForm(update);
        }}
        errors={errors}
        onFieldEdited={removeError}
        options={state.options}
        onSubmit={submit}
      />
      <div className={styles.footerActions}>{actions}</div>

      {product && <PriceRecordsPanel product={product} onChanged={refreshProduct} />}
    </div>
  );
}
