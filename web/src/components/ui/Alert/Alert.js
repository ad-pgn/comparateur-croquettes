import { Check, TriangleAlert } from 'lucide-react';
import styles from './Alert.module.scss';

const ICONS = { error: TriangleAlert, warning: TriangleAlert, success: Check };

/**
 * Message block of the visual identity (component `Alert`). An error is announced immediately by
 * screen readers (`role="alert"`); a warning or a success politely (`role="status"`).
 *
 * @param {object} props
 * @param {'error' | 'warning' | 'success'} props.variant
 * @param {boolean} [props.live] False when the message is placed in a live region that already exists
 *   (`StatusMessage`): the block then has no role of its own.
 * @param {import('react').ReactNode} props.children
 */
export default function Alert({ variant, live = true, children }) {
  const Icon = ICONS[variant];
  const role = variant === 'error' ? 'alert' : 'status';
  return (
    <div className={`${styles.alert} ${styles[variant]}`} role={live ? role : undefined}>
      <Icon aria-hidden="true" className={styles.icon} />
      <div>{children}</div>
    </div>
  );
}
