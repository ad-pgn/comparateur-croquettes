import { ask } from '../src/cli/prompt.js';
import { loadConfig } from '../src/config/index.js';
import { createSequelize } from '../src/database/mysql.js';
import { ConflictError } from '../src/errors/AppError.js';
import { initModels } from '../src/models/index.js';
import { UserRepository } from '../src/repositories/UserRepository.js';
import { AuthService } from '../src/services/AuthService.js';
import { PasswordService } from '../src/services/PasswordService.js';
import { adminAccountSchema } from '../src/validation/auth.js';

/**
 * Creates an administrator account (RG-15: never through the public registration).
 * Usage, from the api folder: npm run admin:create
 * The password is typed twice, without being shown, and is never passed as an argument of the command (it would be
 * visible in the list of processes and in the history of the terminal).
 */
async function main() {
  const [email, password, confirmation] = await ask([
    { label: 'Email address:' },
    {
      label: 'Password (at least 12 characters, with uppercase, lowercase, digit and special character):',
      hidden: true,
    },
    { label: 'Password again:', hidden: true },
  ]);

  const parsed = adminAccountSchema.safeParse({ email, password });
  if (!parsed.success) {
    console.error('Account not created:');
    for (const issue of parsed.error.issues) {
      console.error(`- ${issue.path.join('.')}: ${issue.message}`);
    }
    process.exitCode = 1;
    return;
  }
  if (password !== confirmation) {
    console.error('Account not created: the two passwords are different.');
    process.exitCode = 1;
    return;
  }

  const config = loadConfig();
  const sequelize = createSequelize(config.mysql);
  const authService = new AuthService({
    userRepository: new UserRepository({ models: initModels(sequelize) }),
    passwordService: new PasswordService(),
  });

  try {
    const admin = await authService.createAdministrator(parsed.data);
    console.log(`Administrator created: ${admin.email} (id ${admin.id}).`);
  } catch (error) {
    console.error(
      error instanceof ConflictError
        ? 'Account not created: an account already exists with this email address.'
        : `Account not created: ${error.message}`,
    );
    process.exitCode = 1;
  } finally {
    await sequelize.close();
  }
}

await main();
