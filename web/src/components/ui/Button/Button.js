import Link from 'next/link';
import styles from './Button.module.scss';

/**
 * Button of the visual identity (component `Button`): a `<button>`, or a link styled as a button when
 * `href` is given. One primary button per screen area at most; destructive actions use `danger`.
 *
 * @param {object} props
 * @param {'primary' | 'secondary' | 'danger'} [props.variant]
 * @param {string} [props.href] Renders a link to this address instead of a button.
 * @param {'button' | 'submit'} [props.type]
 * @param {boolean} [props.loading] Disables the button while a request is in progress.
 * @param {string} [props.loadingLabel] Label shown while loading (e.g. « Création du compte… »).
 * @param {boolean} [props.fullWidth]
 * @param {string} [props.className] Extra class (layout given by the parent).
 * @param {import('react').ReactNode} props.children
 */
export default function Button({
  variant = 'primary',
  href,
  type = 'button',
  loading = false,
  loadingLabel,
  fullWidth = false,
  className: extraClassName,
  children,
  ...rest
}) {
  const className = [styles.button, styles[variant], fullWidth ? styles.fullWidth : '', extraClassName]
    .filter(Boolean)
    .join(' ');

  if (href) {
    return (
      <Link href={href} className={className} {...rest}>
        {children}
      </Link>
    );
  }

  return (
    <button
      {...rest}
      type={type}
      className={className}
      disabled={loading || rest.disabled}
      aria-busy={loading || undefined}
    >
      {loading && loadingLabel ? loadingLabel : children}
    </button>
  );
}
