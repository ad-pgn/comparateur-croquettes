import { describe, expect, it } from 'vitest';
import { ApiError } from '../src/lib/api-client.js';
import { GENERIC_ERROR_MESSAGE, NETWORK_ERROR_MESSAGE, toFormErrors } from '../src/lib/form-errors.js';

const messages = {
  fields: {
    email: 'Saisissez une adresse e-mail valide, par exemple nom@exemple.fr.',
    password: 'Le mot de passe ne respecte pas les règles indiquées.',
  },
  codes: {
    EMAIL_ALREADY_USED: { field: 'email', message: 'Cette adresse e-mail est déjà utilisée.' },
    INVALID_CREDENTIALS: { message: 'Adresse e-mail ou mot de passe incorrect.' },
  },
};

const validationError = (errors) =>
  new ApiError({ status: 400, code: 'VALIDATION_ERROR', title: 'Validation failed', errors });

describe('toFormErrors', () => {
  it('shows the French message of each invalid field, once per field', () => {
    const error = validationError([
      { field: 'email', message: 'Invalid email address' },
      { field: 'password', message: 'Must contain at least 12 characters.' },
      { field: 'password', message: 'Must contain a digit.' },
    ]);

    expect(toFormErrors(error, messages)).toEqual({
      fields: { email: messages.fields.email, password: messages.fields.password },
      form: null,
    });
  });

  it('uses a generic French message for a field without its own message', () => {
    expect(toFormErrors(validationError([{ field: 'name', message: 'Required' }]), messages).fields).toEqual({
      name: 'Ce champ n’est pas valide.',
    });
  });

  it('places a known error code under its field', () => {
    const error = new ApiError({ status: 409, code: 'EMAIL_ALREADY_USED', title: 'Conflict' });

    expect(toFormErrors(error, messages)).toEqual({
      fields: { email: 'Cette adresse e-mail est déjà utilisée.' },
      form: null,
    });
  });

  it('places a known error code without field at the top of the form', () => {
    const error = new ApiError({ status: 401, code: 'INVALID_CREDENTIALS', title: 'Unauthorized' });

    expect(toFormErrors(error, messages)).toEqual({ fields: {}, form: 'Adresse e-mail ou mot de passe incorrect.' });
  });

  it('explains a rate limit', () => {
    const error = new ApiError({ status: 429, code: 'TOO_MANY_REQUESTS', title: 'Too many requests' });

    expect(toFormErrors(error, messages).form).toMatch(/Trop de tentatives/);
  });

  it('never shows the English message of the API for an unknown error', () => {
    const error = new ApiError({ status: 500, code: 'INTERNAL_ERROR', detail: 'An unexpected error occurred.' });

    expect(toFormErrors(error, messages)).toEqual({ fields: {}, form: GENERIC_ERROR_MESSAGE });
  });

  it('explains that the server cannot be reached', () => {
    expect(toFormErrors(new TypeError('Failed to fetch'), messages)).toEqual({
      fields: {},
      form: NETWORK_ERROR_MESSAGE,
    });
  });
});
