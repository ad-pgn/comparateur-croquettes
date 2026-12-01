import request from 'supertest';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app.js';
import { createMongoCheck } from '../../src/database/mongodb.js';
import { createMysqlCheck } from '../../src/database/mysql.js';
import { HealthService } from '../../src/services/HealthService.js';
import { openDatabases } from './databases.js';

// Port 1 on the local machine: nothing listens there, so a database "stopped" on that port.
const STOPPED = { host: '127.0.0.1', port: 1 };
const opened = [];

/** Builds the application with real connections, optionally pointing to a stopped database. */
function buildApp(overrides) {
  const databases = openDatabases(overrides);
  opened.push(databases);
  const healthService = new HealthService({
    timeoutMs: 1000,
    checks: { mysql: createMysqlCheck(databases.sequelize), mongodb: createMongoCheck(databases.mongoDb) },
  });
  return createApp({ config: databases.config, healthService, logger: { error: vi.fn() } });
}

afterAll(async () => {
  await Promise.all(opened.map((databases) => databases.close()));
});

describe('GET /api/health with the real databases', () => {
  it('answers 200 when both databases are up', async () => {
    const response = await request(buildApp()).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ data: { status: 'ok', checks: { mysql: 'up', mongodb: 'up' } } });
  });

  it('answers 503 when MySQL is stopped', async () => {
    const response = await request(buildApp({ mysql: STOPPED })).get('/api/health');

    expect(response.status).toBe(503);
    expect(response.body).toEqual({ data: { status: 'error', checks: { mysql: 'down', mongodb: 'up' } } });
  });

  it('answers 503 when MongoDB is stopped', async () => {
    const response = await request(buildApp({ mongo: STOPPED })).get('/api/health');

    expect(response.status).toBe(503);
    expect(response.body).toEqual({ data: { status: 'error', checks: { mysql: 'up', mongodb: 'down' } } });
  });
});
