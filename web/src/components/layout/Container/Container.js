import styles from './Container.module.scss';

/**
 * Centres the content and limits its width (`--content-max`), with the side margins of the layout grid.
 *
 * @param {object} props
 * @param {import('react').ReactNode} props.children
 * @param {string} [props.className]
 */
export default function Container({ children, className }) {
  return <div className={className ? `${styles.container} ${className}` : styles.container}>{children}</div>;
}
