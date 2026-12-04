import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { afterAll, describe, expect, it } from 'vitest';
import { openDatabases } from './databases.js';

const run = promisify(execFile);
const databases = openDatabases();
const email = `admin-${Date.now()}@exemple.test`;

/** Runs `npm run admin:create` (the script itself), the answers being sent on its input. */
async function createAdmin(...lines) {
  const child = run(process.execPath, ['--env-file-if-exists=.env', 'scripts/create-admin.js'], { timeout: 15000 });
  child.child.stdin.end(`${lines.join('\n')}\n`);
  try {
    const { stdout } = await child;
    return { code: 0, output: stdout };
  } catch (error) {
    return { code: error.code, output: `${error.stdout}${error.stderr}` };
  }
}

afterAll(async () => {
  await databases.models.UserAccount.destroy({ where: { email } });
  await databases.close();
});

describe('npm run admin:create (with the MySQL database)', () => {
  it('creates an administrator who can then be found with the admin role', async () => {
    const result = await createAdmin(email.toUpperCase(), 'Admin-Croquettes-2026', 'Admin-Croquettes-2026');

    expect(result.code).toBe(0);
    expect(result.output).toContain(`Administrator created: ${email}`);
    const row = await databases.models.UserAccount.scope('withPasswordHash').findOne({ where: { email } });
    expect(row.role).toBe('admin');
    expect(row.passwordHash).toMatch(/^\$argon2id\$/);
  });

  it('refuses an address already used, with an error code', async () => {
    const result = await createAdmin(email, 'Admin-Croquettes-2026', 'Admin-Croquettes-2026');

    expect(result.code).toBe(1);
    expect(result.output).toContain('an account already exists');
  });

  it('refuses a password that does not meet RG-15, or two different passwords', async () => {
    const weak = await createAdmin('autre-admin@exemple.test', 'court', 'court');
    const different = await createAdmin('autre-admin@exemple.test', 'Admin-Croquettes-2026', 'Admin-Croquettes-2027');

    expect(weak.code).toBe(1);
    expect(weak.output).toContain('password: Must contain at least 12 characters.');
    expect(different.code).toBe(1);
    expect(different.output).toContain('the two passwords are different');
    expect(await databases.models.UserAccount.count({ where: { email: 'autre-admin@exemple.test' } })).toBe(0);
  });
});
