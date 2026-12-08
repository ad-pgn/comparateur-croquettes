'use client';

import { ChevronDown } from 'lucide-react';
import { useId } from 'react';
import Field, { describedByIds } from '../Field/Field';
import styles from './Select.module.scss';

/**
 * Drop-down list of the visual identity (component `Select`): native `<select>`, so the keyboard and screen readers
 * work as usual, with the same label, help and error as `TextField`. Other props (`name`, `value`, `onChange`,
 * `required`…) go to the `<select>`.
 *
 * @param {object} props
 * @param {string} props.label
 * @param {{ value: string | number, label: string }[]} props.options
 * @param {string} [props.placeholder] First option, with an empty value (e.g. « Choisir une marque »).
 * @param {string} [props.help]
 * @param {string} [props.error]
 * @param {string} [props.id] Defaults to a generated id.
 * @param {string} [props.describedBy]
 * @param {import('react').Ref<HTMLSelectElement>} [props.ref]
 */
export default function Select({ label, options, placeholder, help, error, id, describedBy, ref, ...selectProps }) {
  const generatedId = useId();
  const selectId = id ?? generatedId;

  return (
    <Field controlId={selectId} label={label} help={help} error={error}>
      <div className={styles.control}>
        <select
          ref={ref}
          id={selectId}
          className={`${styles.select} ${error ? styles.invalid : ''}`}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedByIds({ controlId: selectId, help, error, describedBy })}
          {...selectProps}
        >
          {placeholder !== undefined && <option value="">{placeholder}</option>}
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDown aria-hidden="true" className={styles.icon} />
      </div>
    </Field>
  );
}
