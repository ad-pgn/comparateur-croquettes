import { describe, expect, it } from 'vitest';
import { HealthService } from '../src/services/HealthService.js';

describe('HealthService', () => {
  it('reports ok without any check', async () => {
    expect(await new HealthService().check()).toEqual({ status: 'ok', checks: {} });
  });

  it('reports a check that takes too long as down', async () => {
    const healthService = new HealthService({
      timeoutMs: 20,
      checks: {
        mysql: async () => {},
        mongodb: () => new Promise((resolve) => setTimeout(resolve, 1000)),
      },
    });

    const startedAt = Date.now();
    const report = await healthService.check();

    expect(report).toEqual({ status: 'error', checks: { mysql: 'up', mongodb: 'down' } });
    expect(Date.now() - startedAt).toBeLessThan(500);
  });
});
