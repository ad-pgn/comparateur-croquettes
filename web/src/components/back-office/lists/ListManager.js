'use client';

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import Alert from '@/components/ui/Alert/Alert';
import Button from '@/components/ui/Button/Button';
import ConfirmDialog from '@/components/ui/ConfirmDialog/ConfirmDialog';
import DataTable from '@/components/ui/DataTable/DataTable';
import Pagination from '@/components/ui/Pagination/Pagination';
import StatusMessage from '@/components/ui/StatusMessage/StatusMessage';
import TextField from '@/components/ui/TextField/TextField';
import { ApiError, apiRequest } from '@/lib/api-client';
import { GENERIC_ERROR_MESSAGE, NETWORK_ERROR_MESSAGE } from '@/lib/form-errors';
import { listHref } from '@/lib/list-params';
import { countLabel, listMessages, usageOf } from '@/lib/item-form';
import PageHeader from '../PageHeader/PageHeader';
import ItemForm from './ItemForm';
import styles from './Lists.module.scss';

/** Parameters of the address passed to the API (the others are ignored). */
const LIST_PARAMS = ['q', 'sort', 'page'];

/** French message for an error of the list. */
function listErrorMessage(error) {
  if (error instanceof ApiError && error.status === 400) {
    return 'L’adresse de cette liste contient un paramètre non valide.';
  }
  return error instanceof TypeError ? NETWORK_ERROR_MESSAGE : GENERIC_ERROR_MESSAGE;
}

/** French message when a deletion is refused. */
function deletionErrorMessage(error, item, messages, usage) {
  if (error instanceof ApiError && error.code === 'REFERENCE_IN_USE') {
    const count = item[usage.field];
    return messages.inUse(count > 1 ? `${count} ${usage.plural}` : usage.one);
  }
  if (error instanceof ApiError && error.code === 'REFERENCE_PROTECTED') {
    return 'Ce constituant est utilisé par les règles de l’application : il ne peut pas être supprimé.';
  }
  if (error instanceof ApiError && error.status === 404) {
    return 'Cet élément a déjà été supprimé.';
  }
  return error instanceof TypeError ? NETWORK_ERROR_MESSAGE : GENERIC_ERROR_MESSAGE;
}

/**
 * Management of one list of the back office (US-16, US-18): search, sorted and paginated list with the number of
 * products using each item, form to add or update an item, deletion after confirmation.
 *
 * The search, the sort and the page are in the address; the list is read again from the API at each change.
 *
 * @param {object} props
 * @param {import('@/lib/item-form').ListDefinition} props.definition
 * @param {string} props.title Title of the page (`<h1>`).
 * @param {import('react').ReactNode} [props.navigation] Shown under the title (e.g. the six reference lists).
 * @param {Record<string, string>} [props.fixedQuery] Always sent to the API, e.g. `{ brand: '3' }`.
 * @param {object} [props.extraBody] Sent with a new item, e.g. `{ brandId: 3 }`.
 * @param {Record<string, string>} [props.fieldMessages] French messages for the invalid fields reported by the API.
 */
export default function ListManager({ definition, title, navigation, fixedQuery, extraBody, fieldMessages }) {
  const messages = listMessages(definition);
  const usage = usageOf(definition);
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { markSignedOut } = useAuth();

  const current = Object.fromEntries(
    LIST_PARAMS.filter((name) => searchParams.has(name)).map((name) => [name, searchParams.get(name)]),
  );
  const query = new URLSearchParams({ ...fixedQuery, ...current }).toString();
  const sort = current.sort ?? definition.defaultSort;
  const defaults = { page: 1, sort: definition.defaultSort };

  const [reloadCount, setReloadCount] = useState(0);
  const requestKey = `${definition.endpoint}?${query}#${reloadCount}`;
  const [result, setResult] = useState({ key: null, items: [], meta: null, error: null });
  const loading = result.key !== requestKey;

  const [editedItem, setEditedItem] = useState(null);
  const [formKey, setFormKey] = useState(0);
  const [message, setMessage] = useState('');
  const [deletion, setDeletion] = useState({ item: null, pending: false, error: '' });
  const formHeadingRef = useRef(null);
  const focusFormRef = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    apiRequest(`${definition.endpoint}${query ? `?${query}` : ''}`, { signal: controller.signal })
      .then((body) => setResult({ key: requestKey, items: body.data, meta: body.meta, error: null }))
      .catch((error) => {
        if (controller.signal.aborted) {
          return;
        }
        if (error instanceof ApiError && error.status === 401) {
          markSignedOut();
          return;
        }
        setResult({ key: requestKey, items: [], meta: null, error: listErrorMessage(error) });
      });
    return () => controller.abort();
  }, [definition.endpoint, query, requestKey, markSignedOut]);

  // The title of the form takes the focus when the administrator chooses an item to update, or leaves it.
  useEffect(() => {
    if (focusFormRef.current) {
      focusFormRef.current = false;
      formHeadingRef.current?.focus();
    }
  }, [editedItem, formKey]);

  const reload = () => setReloadCount((count) => count + 1);

  const startEdit = (item) => {
    setMessage('');
    focusFormRef.current = true;
    setEditedItem(item);
  };

  const showCreateForm = () => {
    setMessage('');
    focusFormRef.current = true;
    setEditedItem(null);
    setFormKey((key) => key + 1);
  };

  const saved = (item) => {
    setMessage(editedItem ? messages.updated(item.name) : messages.added(item.name));
    setEditedItem(null);
    setFormKey((key) => key + 1);
    reload();
  };

  const confirmDeletion = async () => {
    const item = deletion.item;
    setDeletion({ item, pending: true, error: '' });
    try {
      await apiRequest(`${definition.endpoint}/${item.id}`, { method: 'DELETE' });
      setDeletion({ item: null, pending: false, error: '' });
      if (editedItem?.id === item.id) {
        setEditedItem(null);
      }
      setMessage(messages.deleted(item.name));
      reload();
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        markSignedOut();
        return;
      }
      setDeletion({ item, pending: false, error: deletionErrorMessage(error, item, messages, usage) });
    }
  };

  const search = (event) => {
    event.preventDefault();
    const q = new FormData(event.currentTarget).get('q').trim();
    router.push(listHref(pathname, current, { q }, defaults));
  };

  const columns = [
    { key: 'name', label: 'Nom', sortField: 'name', rowHeader: true, render: (item) => item.name },
    ...definition.columns.map((column) => ({ ...column, render: column.value })),
    { key: usage.field, label: usage.label, render: (item) => item[usage.field] },
    {
      key: 'actions',
      label: 'Actions',
      render: (item) => (
        <div className={styles.rowActions}>
          <button type="button" className={styles.rowAction} onClick={() => startEdit(item)}>
            Modifier<span className="visually-hidden"> « {item.name} »</span>
          </button>
          <button
            type="button"
            className={`${styles.rowAction} ${styles.danger}`}
            onClick={() => setDeletion({ item, pending: false, error: '' })}
          >
            Supprimer<span className="visually-hidden"> « {item.name} »</span>
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className={styles.page}>
      <PageHeader title={title} actions={<Button onClick={showCreateForm}>{messages.add}</Button>} />
      {navigation}

      <section className={styles.listSection} aria-labelledby="titre-liste" aria-busy={loading}>
        <h2 id="titre-liste">{definition.title}</h2>
        <StatusMessage>{message}</StatusMessage>

        <form role="search" className={styles.search} onSubmit={search}>
          <TextField
            key={current.q ?? ''}
            label={messages.search}
            name="q"
            type="search"
            defaultValue={current.q ?? ''}
            minLength={2}
            autoComplete="off"
          />
          <Button type="submit" variant="secondary">
            Rechercher
          </Button>
          {current.q && (
            <Link href={listHref(pathname, current, { q: '' }, defaults)} className={styles.clear}>
              Effacer la recherche
            </Link>
          )}
        </form>

        {result.error ? (
          <>
            <Alert variant="error">{result.error}</Alert>
            <p>
              <Link href={pathname}>Revenir au début de la liste</Link>
            </p>
          </>
        ) : result.meta === null ? (
          <p role="status">Chargement…</p>
        ) : (
          <>
            <p className={styles.count}>
              {countLabel(definition, result.meta.totalItems)}
              {current.q ? ` pour « ${current.q} »` : ''}
            </p>
            <DataTable
              caption={definition.title}
              captionHidden
              columns={columns}
              rows={result.items}
              sort={sort}
              sortHref={(value) => listHref(pathname, current, { sort: value }, defaults)}
              emptyMessage={current.q ? 'Aucun résultat pour cette recherche.' : messages.empty}
            />
            <Pagination
              page={result.meta.page}
              totalPages={result.meta.totalPages}
              hrefFor={(page) => listHref(pathname, current, { page }, defaults)}
            />
          </>
        )}
      </section>

      <ItemForm
        key={editedItem ? `edit-${editedItem.id}` : `create-${formKey}`}
        definition={definition}
        item={editedItem}
        extraBody={extraBody}
        fieldMessages={fieldMessages}
        headingRef={formHeadingRef}
        onSaved={saved}
        onCancel={showCreateForm}
      />

      <ConfirmDialog
        open={deletion.item !== null}
        title={deletion.item ? `Supprimer « ${deletion.item.name} » ?` : ''}
        confirmLabel="Supprimer"
        loading={deletion.pending}
        loadingLabel="Suppression…"
        error={deletion.error}
        onConfirm={confirmDeletion}
        onCancel={() => setDeletion({ item: null, pending: false, error: '' })}
      >
        <p>{messages.deletion}</p>
        <p>Un élément utilisé par au moins {usage.one} ne peut pas être supprimé.</p>
      </ConfirmDialog>
    </div>
  );
}
