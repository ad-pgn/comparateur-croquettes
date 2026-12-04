import { describe, expect, it } from 'vitest';
import {
  PASSWORD_RESET_MESSAGES,
  readResetToken,
  validateNewPassword,
  validateResetRequest,
} from '../src/lib/validation/password-reset.js';

describe('validateResetRequest', () => {
  it('accepts a valid address and refuses an invalid one', () => {
    expect(validateResetRequest({ email: 'membre@exemple.fr' })).toEqual({});
    expect(validateResetRequest({ email: 'membre' })).toEqual({ email: PASSWORD_RESET_MESSAGES.email });
  });
});

describe('validateNewPassword', () => {
  it('accepts a password meeting RG-15, typed twice', () => {
    expect(validateNewPassword({ password: 'Croquettes-2026', passwordConfirmation: 'Croquettes-2026' })).toEqual({});
  });

  it('refuses a weak password and a different confirmation', () => {
    expect(validateNewPassword({ password: 'croquettes', passwordConfirmation: 'Croquettes' })).toEqual({
      password: PASSWORD_RESET_MESSAGES.password,
      passwordConfirmation: PASSWORD_RESET_MESSAGES.passwordConfirmation,
    });
  });
});

describe('readResetToken', () => {
  it('reads the token after #jeton=', () => {
    expect(readResetToken('#jeton=AbC_123-xyz')).toBe('AbC_123-xyz');
  });

  it.each(['', '#', '#autre=abc', '#jeton=', '#jeton=<script>'])('finds no valid token in "%s"', (hash) => {
    expect(readResetToken(hash)).toBeNull();
  });
});
