'use client';

import { useId } from 'react';
import FieldMessage from '../FieldMessage/FieldMessage';
import styles from './TextField.module.scss';

/**
 * Text field of the visual identity (component `TextField`): visible label, optional help text and error
 * message, both linked to the input (`aria-describedby`), invalid state announced (`aria-invalid`).
 * Other props (`name`, `type`, `autoComplete`, `required`, `value`, `onChange`…) go to the `<input>`.
 *
 * @param {object} props
 * @param {string} props.label
 * @param {string} [props.help]
 * @param {string} [props.error]
 * @param {string} [props.id] Defaults to a generated id.
 * @param {import('react').ReactNode} [props.action] Element placed inside the field, on the right (e.g. « Afficher »).
 * @param {string} [props.describedBy] Extra ids for `aria-describedby` (e.g. a list of rules).
 * @param {import('react').Ref<HTMLInputElement>} [props.ref]
 */
export default function TextField({ label, help, error, id, action, describedBy, ref, ...inputProps }) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const helpId = `${inputId}-help`;
  const errorId = `${inputId}-error`;
  const describedByIds = [error ? errorId : null, help ? helpId : null, describedBy].filter(Boolean).join(' ');

  return (
    <div className={styles.field}>
      <label htmlFor={inputId} className={styles.label}>
        {label}
      </label>
      <div className={`${styles.control} ${error ? styles.invalid : ''}`}>
        <input
          ref={ref}
          id={inputId}
          className={styles.input}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedByIds || undefined}
          {...inputProps}
        />
        {action}
      </div>
      {error && (
        <FieldMessage id={errorId} type="error">
          {error}
        </FieldMessage>
      )}
      {help && (
        <FieldMessage id={helpId} type="help">
          {help}
        </FieldMessage>
      )}
    </div>
  );
}
