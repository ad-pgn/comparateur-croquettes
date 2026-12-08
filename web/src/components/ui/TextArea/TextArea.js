'use client';

import { useId } from 'react';
import Field, { describedByIds } from '../Field/Field';
import styles from './TextArea.module.scss';

/**
 * Multi-line text field (e.g. the composition of a product), with the same label, help and error as `TextField`.
 * Other props (`name`, `value`, `onChange`, `maxLength`…) go to the `<textarea>`.
 *
 * @param {object} props
 * @param {string} props.label
 * @param {string} [props.help]
 * @param {string} [props.error]
 * @param {string} [props.id] Defaults to a generated id.
 * @param {number} [props.rows] Visible lines (4 by default); the field can be enlarged vertically.
 * @param {string} [props.describedBy]
 * @param {import('react').Ref<HTMLTextAreaElement>} [props.ref]
 */
export default function TextArea({ label, help, error, id, rows = 4, describedBy, ref, ...textareaProps }) {
  const generatedId = useId();
  const textareaId = id ?? generatedId;

  return (
    <Field controlId={textareaId} label={label} help={help} error={error}>
      <textarea
        ref={ref}
        id={textareaId}
        rows={rows}
        className={`${styles.textarea} ${error ? styles.invalid : ''}`}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedByIds({ controlId: textareaId, help, error, describedBy })}
        {...textareaProps}
      />
    </Field>
  );
}
