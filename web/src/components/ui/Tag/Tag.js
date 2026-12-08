import styles from './Tag.module.scss';

/**
 * Information label of the visual identity (component `Tag`), e.g. the status of a product (« Brouillon »).
 * No border and no hover effect: an information never looks clickable.
 *
 * @param {object} props
 * @param {import('react').ReactNode} props.children
 */
export default function Tag({ children }) {
  return <span className={styles.tag}>{children}</span>;
}
