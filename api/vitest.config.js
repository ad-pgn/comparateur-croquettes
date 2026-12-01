import { defineConfig } from 'vitest/config';

// Unit tests: no database, no network. Integration tests have their own configuration.
export default defineConfig({
  test: {
    include: ['tests/**/*.test.js'],
    exclude: ['tests/integration/**', '**/node_modules/**'],
  },
});
