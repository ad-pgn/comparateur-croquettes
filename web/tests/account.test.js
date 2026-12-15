import { describe, expect, it } from 'vitest';
import { ACCOUNT_MESSAGES, validateEmailChange, validatePasswordChange } from '../src/lib/validation/account';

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

describe('Change of the password (US-24)', () => {
  const current = 'Croquettes-2026';
  const strong = 'Gamelle-Pleine-2027!';

  it('asks for the current password, a new one meeting RG-15, typed twice', () => {
    expect(
      validatePasswordChange({ currentPassword: current, newPassword: strong, newPasswordConfirmation: strong }),
    ).toEqual({});
    expect(
      validatePasswordChange({ currentPassword: '', newPassword: 'court', newPasswordConfirmation: 'autre' }),
    ).toEqual({
      currentPassword: ACCOUNT_MESSAGES.currentPassword,
      newPassword: ACCOUNT_MESSAGES.newPassword,
      newPasswordConfirmation: ACCOUNT_MESSAGES.newPasswordConfirmation,
    });
  });

  it('refuses the current password as the new one', () => {
    expect(
      validatePasswordChange({ currentPassword: strong, newPassword: strong, newPasswordConfirmation: strong }),
    ).toEqual({ newPassword: ACCOUNT_MESSAGES.samePassword });
  });
});
