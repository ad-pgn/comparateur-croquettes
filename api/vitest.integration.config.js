import { existsSync } from 'node:fs';
import { defineConfig } from 'vitest/config';

// Integration tests run against the Docker databases, with the credentials of api/.env.
if (existsSync('.env')) {
  process.loadEnvFile('.env');
}

export default defineConfig({
  test: {
    include: ['tests/integration/**/*.test.js'],
    // Test files share the same databases: one at a time.
    fileParallelism: false,
    testTimeout: 15000,
    hookTimeout: 15000,
  },
});
