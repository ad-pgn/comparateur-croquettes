import { describe, expect, it } from 'vitest';
import { backOfficeAccess } from '../src/lib/back-office-access.js';

describe('backOfficeAccess (US-15)', () => {
  it('lets an administrator in', () => {
    expect(backOfficeAccess('authenticated', { role: 'admin' })).toBe('granted');
  });

  it('refuses a member, whatever else is known', () => {
    expect(backOfficeAccess('authenticated', { role: 'member' })).toBe('denied');
    expect(backOfficeAccess('authenticated', null)).toBe('denied');
    expect(backOfficeAccess('authenticated', { role: 'Admin' })).toBe('denied');
  });

  it('sends a visitor without session to the login page', () => {
    expect(backOfficeAccess('anonymous', null)).toBe('login');
  });

  it('sends an administrator who has just logged out to the home page', () => {
    expect(backOfficeAccess('anonymous', null, true)).toBe('home');
  });

  it('waits for the answer of the API, and shows an error when it cannot be reached', () => {
    expect(backOfficeAccess('loading', null)).toBe('loading');
    expect(backOfficeAccess('unknown', null)).toBe('error');
  });
});
