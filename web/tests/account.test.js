import { describe, expect, it } from 'vitest';
import { ACCOUNT_MESSAGES, validateEmailChange } from '../src/lib/validation/account';

describe('Change of the email address (US-23)', () => {
  it('asks for a valid address, different from the current one, and the current password', () => {
    expect(validateEmailChange({ email: ' Camille@Exemple.fr ', currentPassword: 'x' }, 'membre@exemple.fr')).toEqual(
      {},
    );
    expect(validateEmailChange({ email: 'camille@', currentPassword: '' }, 'membre@exemple.fr')).toEqual({
      email: ACCOUNT_MESSAGES.email,
      currentPassword: ACCOUNT_MESSAGES.currentPassword,
    });
    // The same address, whatever its case.
    expect(validateEmailChange({ email: 'MEMBRE@exemple.fr', currentPassword: 'x' }, 'membre@exemple.fr')).toEqual({
      email: ACCOUNT_MESSAGES.sameEmail,
    });
  });
});
