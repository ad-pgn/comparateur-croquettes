import { describe, expect, it } from 'vitest';
import { LOGIN_MESSAGES, validateLogin } from '../src/lib/validation/login.js';

describe('validateLogin', () => {
  it('accepts filled-in fields, without checking the password rule', () => {
    expect(validateLogin({ email: 'membre@exemple.fr', password: 'ancien' })).toEqual({});
  });

  it('reports an invalid address and an empty password', () => {
    expect(validateLogin({ email: 'membre', password: '' })).toEqual({
      email: LOGIN_MESSAGES.email,
      password: LOGIN_MESSAGES.password,
    });
  });
});
