import FieldMessage from '../FieldMessage/FieldMessage';
import styles from './Field.module.scss';

/**
 * Ids of the elements that describe a form control, for its `aria-describedby`: the error first, then the help.
 *
 * @param {object} options
 * @param {string} options.controlId
 * @param {string} [options.help]
 * @param {string} [options.error]
 * @param {string} [options.describedBy] Extra ids (e.g. a list of rules).
 * @returns {string | undefined}
 */
export function describedByIds({ controlId, help, error, describedBy }) {
  const ids = [error ? `${controlId}-error` : null, help ? `${controlId}-help` : null, describedBy];
  return ids.filter(Boolean).join(' ') || undefined;
}

/**
 * Frame shared by the form controls (`TextField`, `Select`, `TextArea`): visible label, then the control, then the
 * error message and the help text, whose ids are given by {@link describedByIds}.
 *
 * @param {object} props
 * @param {string} props.controlId
 * @param {string} props.label
 * @param {string} [props.help]
 * @param {string} [props.error]
 * @param {import('react').ReactNode} props.children The control.
 */
export default function Field({ controlId, label, help, error, children }) {
  return (
    <div className={styles.field}>
      <label htmlFor={controlId} className={styles.label}>
        {label}
      </label>
      {children}
      {error && (
        <FieldMessage id={`${controlId}-error`} type="error">
          {error}
        </FieldMessage>
      )}
      {help && (
        <FieldMessage id={`${controlId}-help`} type="help">
          {help}
        </FieldMessage>
      )}
    </div>
  );
}
