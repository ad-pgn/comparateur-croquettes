import { describe, expect, it } from 'vitest';
import { AccountPurgeService, INACTIVITY_YEARS, inactivityCutoff } from '../src/services/AccountPurgeService.js';

/** Repository that records the date it was given. */
function fakeRepository() {
  return {
    calls: [],
    async countInactiveMembers(before) {
      this.calls.push(['count', before]);
      return 3;
    },
    async deleteInactiveMembers(before) {
      this.calls.push(['delete', before]);
      return 3;
    },
  };
}

describe('Purge of the member accounts left unused (issue #134)', () => {
  it(`counts as unused an account without login for ${INACTIVITY_YEARS} years, to the day`, () => {
    expect(inactivityCutoff(new Date('2026-12-22T13:00:00.000Z'))).toEqual(new Date('2023-12-22T13:00:00.000Z'));
    // 29 February: the same date, 3 years earlier, is 1 March.
    expect(inactivityCutoff(new Date('2028-02-29T00:00:00.000Z'))).toEqual(new Date('2025-03-01T00:00:00.000Z'));
  });

  it('deletes the accounts without login since the cutoff date', async () => {
    const userRepository = fakeRepository();
    const service = new AccountPurgeService({ userRepository, now: () => new Date('2026-12-22T13:00:00.000Z') });

    const result = await service.purge();

    expect(result).toEqual({ before: new Date('2023-12-22T13:00:00.000Z'), count: 3, dryRun: false });
    expect(userRepository.calls).toEqual([['delete', new Date('2023-12-22T13:00:00.000Z')]]);
  });

  it('only counts them in a dry run, and deletes nothing', async () => {
    const userRepository = fakeRepository();
    const service = new AccountPurgeService({ userRepository, now: () => new Date('2026-12-22T13:00:00.000Z') });

    const result = await service.purge({ dryRun: true });

    expect(result.dryRun).toBe(true);
    expect(userRepository.calls.map(([call]) => call)).toEqual(['count']);
  });
});
