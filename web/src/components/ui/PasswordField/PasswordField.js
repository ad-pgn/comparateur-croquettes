'use client';

import { Check, X } from 'lucide-react';
import { useId, useState } from 'react';
import { PASSWORD_RULES } from '@/lib/password-policy';
import TextField from '../TextField/TextField';
import styles from './PasswordField.module.scss';

/**
 * Password field: « Afficher » / « Masquer » button and, for a new password, the list of the RG-15 rules
 * with the state of each one while typing (rule shared with the API).
 *
 * @param {object} props
 * @param {string} props.label
 * @param {string} props.value
 * @param {boolean} [props.showRules] Shows the RG-15 rules (new password only, not at login).
 * @param {string} [props.error]
 * @param {string} [props.help]
 * @param {string} [props.id] Defaults to a generated id.
 */
export default function PasswordField({ label, value, showRules = false, error, help, id, ...inputProps }) {
  const [visible, setVisible] = useState(false);
  const rulesId = useId();
  const generatedId = useId();
  const inputId = id ?? generatedId;

  const toggle = (
    <button
      type="button"
      className={styles.toggle}
      aria-controls={inputId}
      aria-label={visible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
      onClick={() => setVisible((current) => !current)}
    >
      {visible ? 'Masquer' : 'Afficher'}
    </button>
  );

  return (
    <div className={styles.wrapper}>
      <TextField
        id={inputId}
        label={label}
        type={visible ? 'text' : 'password'}
        value={value}
        error={error}
        help={help}
        action={toggle}
        describedBy={showRules ? rulesId : undefined}
        autoCapitalize="none"
        spellCheck={false}
        {...inputProps}
      />
      {showRules && (
        <div id={rulesId} className={styles.rules}>
          <p className={styles.rulesTitle}>Le mot de passe doit contenir :</p>
          <ul className={styles.ruleList}>
            {PASSWORD_RULES.filter((rule) => rule.id !== 'max_length').map((rule) => {
              const met = rule.test(value ?? '');
              const Icon = met ? Check : X;
              return (
                <li key={rule.id} className={met ? styles.met : styles.unmet}>
                  <Icon aria-hidden="true" className={styles.ruleIcon} />
                  {rule.label}
                  <span className="visually-hidden">{met ? ' : respecté' : ' : non respecté'}</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
