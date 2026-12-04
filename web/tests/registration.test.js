import { describe, expect, it } from 'vitest';
import { REGISTRATION_MESSAGES, validateRegistration } from '../src/lib/validation/registration.js';

const valid = {
  email: 'membre@exemple.fr',
  password: 'Croquettes-2026',
  passwordConfirmation: 'Croquettes-2026',
  privacyAccepted: true,
};

describe('validateRegistration', () => {
  it('accepts a complete and valid form', () => {
    expect(validateRegistration(valid)).toEqual({});
  });

  it('accepts an address with surrounding spaces (removed by the API)', () => {
    expect(validateRegistration({ ...valid, email: ' membre@exemple.fr ' })).toEqual({});
  });

  it.each(['', 'membre', 'membre@exemple', 'membre @exemple.fr'])('refuses the address "%s"', (email) => {
    expect(validateRegistration({ ...valid, email })).toEqual({ email: REGISTRATION_MESSAGES.email });
  });

  it('refuses a password that does not meet rule RG-15', () => {
    const errors = validateRegistration({ ...valid, password: 'croquettes', passwordConfirmation: 'croquettes' });

    expect(errors).toEqual({ password: REGISTRATION_MESSAGES.password });
  });

  it('refuses two different passwords', () => {
    expect(validateRegistration({ ...valid, passwordConfirmation: 'Croquettes-2027' })).toEqual({
      passwordConfirmation: REGISTRATION_MESSAGES.passwordConfirmation,
    });
  });

  it('requires the privacy policy to be accepted', () => {
    expect(validateRegistration({ ...valid, privacyAccepted: false })).toEqual({
      privacyAccepted: REGISTRATION_MESSAGES.privacyAccepted,
    });
  });

  it('reports every invalid field at once', () => {
    const errors = validateRegistration({ email: '', password: '', passwordConfirmation: '', privacyAccepted: false });

    expect(Object.keys(errors)).toEqual(['email', 'password', 'passwordConfirmation', 'privacyAccepted']);
  });
});
