import { describe, expect, it } from 'vitest';
import { personalDataFileName, personalDataText } from '../src/lib/personal-data.js';

describe('Export of the personal data (US-C5)', () => {
  it('names the file after the day of the export in France', () => {
    expect(personalDataFileName('2026-12-15T10:00:00.000Z')).toBe('mes-donnees-comparateur-croquettes-2026-12-15.json');
    // Late evening in UTC is already the next day in France.
    expect(personalDataFileName('2026-12-14T23:30:00.000Z')).toBe('mes-donnees-comparateur-croquettes-2026-12-15.json');
  });

  it('writes indented JSON, which gives back the same data', () => {
    const document = { exportedAt: '2026-12-15T10:00:00.000Z', account: { email: 'camille.martin@exemple.test' } };

    const text = personalDataText(document);

    expect(text).toContain('\n  "account": {\n    "email": "camille.martin@exemple.test"\n  }');
    expect(JSON.parse(text)).toEqual(document);
  });
});
