import { parseArgs } from 'node:util';
import { loadConfig } from '../src/config/index.js';
import { createSequelize } from '../src/database/mysql.js';
import { initModels } from '../src/models/index.js';
import { UserRepository } from '../src/repositories/UserRepository.js';
import { AccountPurgeService, INACTIVITY_YEARS } from '../src/services/AccountPurgeService.js';

/**
 * Deletes the member accounts without login for 3 years, with their favourites, comparisons, searches, sessions and
 * reset tokens (issue #134). Administrator accounts are never deleted.
 * Usage, from the api folder:
 *   npm run accounts:purge                 deletes the accounts
 *   npm run accounts:purge -- --dry-run    shows how many accounts would be deleted, deletes nothing
 * Only numbers are shown: no email address of a member is written in the output (nor in the logs of a scheduled run).
 */
async function main() {
  const { values } = parseArgs({ options: { 'dry-run': { type: 'boolean', default: false } } });
  const sequelize = createSequelize(loadConfig().mysql);
  const service = new AccountPurgeService({ userRepository: new UserRepository({ models: initModels(sequelize) }) });

  try {
    const { before, count, dryRun } = await service.purge({ dryRun: values['dry-run'] });
    const since = before.toISOString().slice(0, 10);
    console.log(
      dryRun
        ? `Dry run: ${count} member account(s) without login since ${since} (${INACTIVITY_YEARS} years) would be deleted.`
        : `${count} member account(s) without login since ${since} (${INACTIVITY_YEARS} years) deleted.`,
    );
  } catch (error) {
    console.error(`Purge not done: ${error.message}`);
    process.exitCode = 1;
  } finally {
    await sequelize.close();
  }
}

await main();
