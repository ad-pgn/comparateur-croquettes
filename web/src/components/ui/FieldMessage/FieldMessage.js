import { TriangleAlert } from 'lucide-react';
import styles from './FieldMessage.module.scss';

/**
 * Help text or error message below a form field. The error has an icon and a text: colour is never
 * the only way to convey it. Its `id` is referenced by the field's `aria-describedby`.
 *
 * @param {object} props
 * @param {string} props.id
 * @param {'help' | 'error'} props.type
 * @param {import('react').ReactNode} props.children
 */
export default function FieldMessage({ id, type, children }) {
  if (type === 'error') {
    return (
      <p id={id} className={styles.error}>
        <TriangleAlert aria-hidden="true" className={styles.icon} />
        <span>{children}</span>
      </p>
    );
  }
  return (
    <p id={id} className={styles.help}>
      {children}
    </p>
  );
}
