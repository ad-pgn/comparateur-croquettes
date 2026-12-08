'use client';

import { useId, useState } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import Button from '@/components/ui/Button/Button';
import Checkbox from '@/components/ui/Checkbox/Checkbox';
import ErrorSummary from '@/components/ui/ErrorSummary/ErrorSummary';
import Select from '@/components/ui/Select/Select';
import TextField from '@/components/ui/TextField/TextField';
import { ApiError, apiRequest } from '@/lib/api-client';
import { toFormErrors } from '@/lib/form-errors';
import { formFields, initialValues, toPayload, validateReference } from '@/lib/references';
import styles from './References.module.scss';

/** French messages for the errors of the API (which answers in English). */
const API_MESSAGES = {
  codes: {
    ALREADY_EXISTS: {
      fields: {
        name: 'Ce nom est déjà utilisé.',
        code: 'Ce code est déjà utilisé.',
        euCode: 'Ce numéro est déjà utilisé par un autre additif.',
      },
      message: 'Cette valeur est déjà utilisée.',
    },
    REFERENCE_PROTECTED: {
      field: 'isMandatory',
      message: 'Ce constituant est utilisé par les règles de l’application : ce choix ne peut pas changer.',
    },
    NOT_FOUND: { message: 'Cet élément n’existe plus : il a peut-être été supprimé entre-temps.' },
  },
};

/**
 * Form to add an item to a reference list, or to update one (US-18). The fields depend on the list.
 *
 * @param {object} props
 * @param {import('@/lib/references').ReferenceDefinition} props.reference
 * @param {object | null} props.item Item to update; null to add one.
 * @param {(item: object) => void} props.onSaved
 * @param {() => void} [props.onCancel] Leaves the update.
 * @param {import('react').Ref<HTMLHeadingElement>} [props.headingRef] Title of the form, focused when it changes.
 */
export default function ReferenceForm({ reference, item, onSaved, onCancel, headingRef }) {
  const mode = item ? 'edit' : 'create';
  const { markSignedOut } = useAuth();
  const idPrefix = useId();
  const [values, setValues] = useState(() => initialValues(reference, item));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [submitCount, setSubmitCount] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  const fields = formFields(reference, mode);
  const fieldId = (name) => `${idPrefix}-${name}`;
  const title = item ? `Modifier « ${item.name} »` : `Ajouter un ${reference.singular}`;

  const update = (name, value) => {
    setValues((current) => ({ ...current, [name]: value }));
    // The message of a field disappears as soon as it is changed.
    setErrors(({ [name]: _removed, ...others }) => others);
  };

  const submit = async (event) => {
    event.preventDefault();
    setSubmitCount((count) => count + 1);
    setFormError(null);

    const clientErrors = validateReference(reference, values, mode);
    setErrors(clientErrors);
    if (Object.keys(clientErrors).length > 0) {
      return;
    }

    setSubmitting(true);
    try {
      const path = item ? `/admin/${reference.slug}/${item.id}` : `/admin/${reference.slug}`;
      const { data } = await apiRequest(path, {
        method: item ? 'PATCH' : 'POST',
        body: toPayload(reference, values, mode),
      });
      onSaved(data);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        markSignedOut();
        return;
      }
      const result = toFormErrors(error, API_MESSAGES);
      setErrors(result.fields);
      setFormError(result.form);
      setSubmitting(false);
    }
  };

  const summary = fields
    .filter((field) => errors[field.name])
    .map((field) => ({ fieldId: fieldId(field.name), message: errors[field.name] }));

  return (
    <section className={styles.formSection} aria-labelledby={`${idPrefix}-title`}>
      <h2 id={`${idPrefix}-title`} ref={headingRef} tabIndex={-1} className={styles.formTitle}>
        {title}
      </h2>
      <form className={styles.form} onSubmit={submit} noValidate>
        <ErrorSummary errors={summary} message={formError} submitCount={submitCount} />
        {item && reference.slug === 'constituents' && (
          <p className={styles.readOnly}>
            Code technique : <code>{item.code}</code> (il ne peut pas être modifié).
          </p>
        )}
        {fields.map((field) => {
          const common = { id: fieldId(field.name), name: field.name, error: errors[field.name] };
          if (field.type === 'checkbox') {
            return (
              <Checkbox
                key={field.name}
                {...common}
                label={field.label}
                checked={values[field.name]}
                onChange={(event) => update(field.name, event.target.checked)}
              />
            );
          }
          if (field.type === 'select') {
            return (
              <Select
                key={field.name}
                {...common}
                label={field.label}
                help={field.help}
                options={field.options}
                placeholder="Choisir"
                required
                value={values[field.name]}
                onChange={(event) => update(field.name, event.target.value)}
              />
            );
          }
          return (
            <TextField
              key={field.name}
              {...common}
              label={field.label}
              help={field.help}
              required={Boolean(field.requiredMessage)}
              maxLength={field.maxLength}
              inputMode={field.type === 'number' ? 'numeric' : undefined}
              autoComplete="off"
              value={values[field.name]}
              onChange={(event) => update(field.name, event.target.value)}
            />
          );
        })}
        <div className={styles.formActions}>
          <Button type="submit" loading={submitting} loadingLabel="Enregistrement…">
            {item ? 'Enregistrer' : 'Ajouter'}
          </Button>
          {item && (
            <Button variant="secondary" onClick={onCancel} disabled={submitting}>
              Annuler la modification
            </Button>
          )}
        </div>
      </form>
    </section>
  );
}
