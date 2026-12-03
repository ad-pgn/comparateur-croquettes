import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { findUnmetPasswordRules, PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from '../../shared/password-policy.js';
import { PasswordService } from '../src/services/PasswordService.js';
import { newPasswordSchema } from '../src/validation/password.js';

const VALID = 'Croquettes-2026';

describe('Password rule RG-15', () => {
  it.each([VALID, 'Àbcdéfgh1234 ', 'Chien!Chat?42x', `A1!${'a'.repeat(PASSWORD_MAX_LENGTH - 3)}`])(
    'accepts %s',
    (password) => {
      expect(findUnmetPasswordRules(password)).toEqual([]);
    },
  );

  it.each([
    ['Court-1A', ['min_length']],
    ['croquettes-2026', ['uppercase']],
    ['CROQUETTES-2026', ['lowercase']],
    ['Croquettes-chien', ['digit']],
    ['Croquettes2026x', ['special']],
    [`A1!${'a'.repeat(PASSWORD_MAX_LENGTH)}`, ['max_length']],
    ['', ['min_length', 'uppercase', 'lowercase', 'digit', 'special']],
  ])('refuses %s and names the unmet rules', (password, expected) => {
    expect(findUnmetPasswordRules(password).map((rule) => rule.id)).toEqual(expected);
  });

  it('counts characters, not bytes (an accented letter or an emoji is one character)', () => {
    const password = 'Éé1!🐕🐕🐕🐕🐕🐕🐕🐕';

    expect([...password]).toHaveLength(PASSWORD_MIN_LENGTH);
    expect(findUnmetPasswordRules(password)).toEqual([]);
  });

  it('reports every unmet rule in the API error format', () => {
    const result = z.object({ password: newPasswordSchema }).safeParse({ password: 'court' });

    expect(result.success).toBe(false);
    expect(result.error.issues.map((issue) => issue.message)).toEqual([
      'Must contain at least 12 characters.',
      'Must contain an uppercase letter.',
      'Must contain a digit.',
      'Must contain a special character.',
    ]);
    expect(result.error.issues.every((issue) => issue.path.join('.') === 'password')).toBe(true);
  });
});

describe('PasswordService (Argon2id)', () => {
  const service = new PasswordService();

  it('produces an Argon2id hash with the OWASP settings, never the password itself', async () => {
    const hash = await service.hash(VALID);

    expect(hash).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
    expect(hash).not.toContain(VALID);
  });

  it('produces a different hash each time for the same password (random salt)', async () => {
    expect(await service.hash(VALID)).not.toBe(await service.hash(VALID));
  });

  it('verifies the right password and refuses a wrong one', async () => {
    const hash = await service.hash(VALID);

    expect(await service.verify(hash, VALID)).toBe(true);
    expect(await service.verify(hash, 'Croquettes-2027')).toBe(false);
  });

  it('treats a malformed hash as a mismatch instead of throwing', async () => {
    expect(await service.verify('not-a-hash', VALID)).toBe(false);
  });

  it('detects a hash made with older settings', async () => {
    const weaker = new PasswordService({ options: { type: 2, memoryCost: 8192, timeCost: 1, parallelism: 1 } });

    expect(service.needsRehash(await weaker.hash(VALID))).toBe(true);
    expect(service.needsRehash(await service.hash(VALID))).toBe(false);
  });
});
