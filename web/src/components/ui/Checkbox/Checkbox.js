'use client';

import { useId } from 'react';
import FieldMessage from '../FieldMessage/FieldMessage';
import styles from './Checkbox.module.scss';

/**
 * Checkbox of the visual identity (component `Checkbox`): a native checkbox, restyled, with its label
 * (clickable) and an optional error message. Other props go to the `<input>`.
 *
 * @param {object} props
 * @param {import('react').ReactNode} props.label May contain a link (e.g. privacy policy).
 * @param {string} [props.error]
 * @param {string} [props.id]
 */
export default function Checkbox({ label, error, id, ...inputProps }) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const errorId = `${inputId}-error`;

  return (
    <div className={styles.field}>
      <div className={styles.row}>
        <input
          id={inputId}
          type="checkbox"
          className={`${styles.box} ${error ? styles.invalid : ''}`}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          {...inputProps}
        />
        <label htmlFor={inputId} className={styles.label}>
          {label}
        </label>
      </div>
      {error && (
        <FieldMessage id={errorId} type="error">
          {error}
        </FieldMessage>
      )}
    </div>
  );
}
