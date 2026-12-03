import { describe, expect, it } from 'vitest';
import { findUnmetPasswordRules, PASSWORD_RULES } from '../src/lib/password-policy.js';

describe('Password rule RG-15 in the web application', () => {
  it('uses the rule shared with the API', () => {
    expect(PASSWORD_RULES.map((rule) => rule.id)).toEqual([
      'min_length',
      'max_length',
      'uppercase',
      'lowercase',
      'digit',
      'special',
    ]);
  });

  it('gives a French label for each unmet rule', () => {
    expect(findUnmetPasswordRules('croquettes').map((rule) => rule.label)).toEqual([
      'Au moins 12 caractères',
      'Une lettre majuscule',
      'Un chiffre',
      'Un caractère spécial (ponctuation, symbole ou espace)',
    ]);
  });
});
