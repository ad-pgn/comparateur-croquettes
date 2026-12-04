import { PassThrough, Readable } from 'node:stream';
import { describe, expect, it } from 'vitest';
import { ask } from '../src/cli/prompt.js';
import { AuthService } from '../src/services/AuthService.js';
import { PasswordService } from '../src/services/PasswordService.js';
import { FakeUserRepository } from './helpers/FakeUserRepository.js';

describe('AuthService.createAdministrator', () => {
  it('creates an account with the admin role, an Argon2id hash and the date of acceptance', async () => {
    const users = new FakeUserRepository();
    const service = new AuthService({
      userRepository: users,
      passwordService: new PasswordService(),
      now: () => new Date('2026-12-04T10:00:00Z'),
    });

    const admin = await service.createAdministrator({ email: 'admin@exemple.fr', password: 'Admin-Croquettes-2026' });

    expect(admin).toEqual({ id: 1, email: 'admin@exemple.fr', role: 'admin' });
    expect(users.users[0].passwordHash).toMatch(/^\$argon2id\$/);
    expect(users.users[0].privacyAcceptedAt).toEqual(new Date('2026-12-04T10:00:00Z'));
  });

  it('refuses an address already used by a member', async () => {
    const users = new FakeUserRepository();
    const service = new AuthService({ userRepository: users, passwordService: new PasswordService() });
    await service.register({ email: 'membre@exemple.fr', password: 'Croquettes-2026' });

    await expect(
      service.createAdministrator({ email: 'membre@exemple.fr', password: 'Admin-Croquettes-2026' }),
    ).rejects.toMatchObject({ code: 'EMAIL_ALREADY_USED' });
    expect(users.users[0].role).toBe('member');
  });
});

describe('ask (answers read from a non-interactive input)', () => {
  it('returns one answer per question, in order, and shows each question', async () => {
    const output = new PassThrough();
    let shown = '';
    output.on('data', (chunk) => {
      shown += chunk;
    });

    const answers = await ask([{ label: 'Email:' }, { label: 'Password:', hidden: true }], {
      input: Readable.from(['admin@exemple.fr\nSecret-2026!\n']),
      output,
    });

    expect(answers).toEqual(['admin@exemple.fr', 'Secret-2026!']);
    expect(shown).toBe('Email:\nPassword:\n');
  });

  it('gives empty answers when the input ends early', async () => {
    const answers = await ask([{ label: 'A' }, { label: 'B' }], {
      input: Readable.from(['seule\n']),
      output: new PassThrough(),
    });

    expect(answers).toEqual(['seule', '']);
  });
});
