'use client';

import { useEffect, useId, useRef } from 'react';
import styles from './ErrorSummary.module.scss';

/**
 * Summary of the errors of a form, shown at the top of it after a submission (RGAA, topic 11).
 * It receives the focus when it appears: screen readers read its title, and keyboard users start from
 * it. Each error is a link that moves the focus to the field concerned.
 *
 * @param {object} props
 * @param {{ fieldId: string, message: string }[]} props.errors
 * @param {string} [props.message] Error that concerns the whole form (e.g. server unreachable).
 * @param {number} props.submitCount Incremented at each submission: the summary takes the focus again.
 */
export default function ErrorSummary({ errors, message, submitCount }) {
  const ref = useRef(null);
  const titleId = useId();
  const hasContent = errors.length > 0 || Boolean(message);

  useEffect(() => {
    if (hasContent) {
      ref.current?.focus();
    }
  }, [hasContent, submitCount]);

  if (!hasContent) {
    return null;
  }

  const title =
    errors.length === 0
      ? 'Le formulaire n’a pas pu être envoyé'
      : `Le formulaire contient ${errors.length} erreur${errors.length > 1 ? 's' : ''}`;

  const focusField = (event, fieldId) => {
    event.preventDefault();
    document.getElementById(fieldId)?.focus();
  };

  return (
    <div ref={ref} className={styles.summary} tabIndex={-1} aria-labelledby={titleId}>
      <h2 id={titleId} className={styles.title}>
        {title}
      </h2>
      {message && <p>{message}</p>}
      {errors.length > 0 && (
        <ul className={styles.list}>
          {errors.map((error) => (
            <li key={error.fieldId}>
              <a href={`#${error.fieldId}`} onClick={(event) => focusField(event, error.fieldId)}>
                {error.message}
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
