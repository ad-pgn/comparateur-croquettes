import styles from './PageHeader.module.scss';

/**
 * Header of a back-office page (screen E7): the title, and the actions of the page on the right (e.g.
 * « Nouveau produit »). On a narrow screen, the actions go below the title.
 *
 * @param {object} props
 * @param {string} props.title Title of the page (`<h1>`).
 * @param {import('react').ReactNode} [props.actions] Buttons; one primary button at most.
 */
export default function PageHeader({ title, actions }) {
  return (
    <div className={styles.header}>
      <h1>{title}</h1>
      {actions && <div className={styles.actions}>{actions}</div>}
    </div>
  );
}
