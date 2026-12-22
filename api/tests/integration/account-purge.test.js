import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { UserRepository } from '../../src/repositories/UserRepository.js';
import { AuthService } from '../../src/services/AuthService.js';
import { PasswordService } from '../../src/services/PasswordService.js';
import { openDatabases } from './databases.js';

const run = promisify(execFile);
const databases = openDatabases();
const { models, sequelize } = databases;
const { UserAccount, Favorite, Product } = models;
const suffix = Date.now();
const PASSWORD = 'Croquettes-2026';
const emails = {
  oldLogin: `purge-ancienne-connexion-${suffix}@exemple.test`,
  neverLogged: `purge-jamais-connecte-${suffix}@exemple.test`,
  recent: `purge-recent-${suffix}@exemple.test`,
  admin: `purge-admin-${suffix}@exemple.test`,
};
/** Far in the past: no real account of the database can be older, so the test deletes only its own accounts. */
const BEFORE = new Date('2000-01-01T00:00:00.000Z');
const OLD = new Date('1999-06-01T00:00:00.000Z');

const userRepository = new UserRepository({ models });
const authService = new AuthService({ userRepository, passwordService: new PasswordService() });
const accounts = {};

beforeAll(async () => {
  for (const [key, email] of Object.entries(emails)) {
    accounts[key] =
      key === 'admin'
        ? await authService.createAdministrator({ email, password: PASSWORD })
        : await authService.register({ email, password: PASSWORD });
  }
  // Last login 7 years ago; an account without any login date (created before the column) counts from its creation.
  await UserAccount.update({ lastLoginAt: OLD }, { where: { id: [accounts.oldLogin.id, accounts.admin.id] } });
  await sequelize.query('UPDATE user_account SET last_login_at = NULL, created_at = ? WHERE user_account_id IN (?)', {
    replacements: [OLD, [accounts.neverLogged.id, accounts.admin.id]],
  });
  const product = await Product.findOne({ attributes: ['id'] });
  if (product) {
    await Favorite.create({ userAccountId: accounts.oldLogin.id, productId: product.id });
  }
});

afterAll(async () => {
  await UserAccount.destroy({ where: { email: Object.values(emails) } });
  await databases.close();
});

const remaining = async () =>
  (await UserAccount.findAll({ where: { email: Object.values(emails) }, attributes: ['email'] })).map(
    (user) => user.email,
  );

describe('Purge of the member accounts left unused, with the MySQL database (issue #134)', () => {
  it('records the date of the registration, then of each successful login', async () => {
    const before = await UserAccount.findByPk(accounts.recent.id);
    expect(before.lastLoginAt).toBeInstanceOf(Date);

    await new Promise((resolve) => setTimeout(resolve, 1100));
    await authService.authenticate({ email: emails.recent, password: PASSWORD });

    const after = await UserAccount.findByPk(accounts.recent.id);
    expect(after.lastLoginAt.getTime()).toBeGreaterThan(before.lastLoginAt.getTime());
  });

  it('npm run accounts:purge -- --dry-run gives a number only, and deletes nothing', async () => {
    const { stdout } = await run(
      process.execPath,
      ['--env-file-if-exists=.env', 'scripts/purge-accounts.js', '--dry-run'],
      { timeout: 15000 },
    );

    expect(stdout).toMatch(/^Dry run: \d+ member account\(s\) without login since \d{4}-\d{2}-\d{2} \(3 years\)/);
    expect(stdout).not.toContain('@');
    expect(await remaining()).toHaveLength(4);
  });

  it('counts, then deletes, the member accounts without login since the date, with their data', async () => {
    expect(await userRepository.countInactiveMembers(BEFORE)).toBe(2);

    expect(await userRepository.deleteInactiveMembers(BEFORE)).toBe(2);

    // The recent member and the administrator stay, even with an old login.
    expect((await remaining()).toSorted()).toEqual([emails.admin, emails.recent].toSorted());
    expect(await Favorite.count({ where: { userAccountId: accounts.oldLogin.id } })).toBe(0);
  });
});
