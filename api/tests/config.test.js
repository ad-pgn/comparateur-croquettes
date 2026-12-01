import { describe, expect, it } from 'vitest';
import { loadConfig } from '../src/config/index.js';

describe('loadConfig', () => {
  it('applies default values', () => {
    expect(loadConfig({})).toEqual({ env: 'development', port: 3001, bodyLimit: '100kb' });
  });

  it('reads and converts the environment variables', () => {
    const config = loadConfig({ NODE_ENV: 'production', PORT: '4000', BODY_LIMIT: '50kb' });

    expect(config).toEqual({ env: 'production', port: 4000, bodyLimit: '50kb' });
  });

  it('refuses an invalid configuration and lists every invalid variable', () => {
    expect(() => loadConfig({ NODE_ENV: 'staging', PORT: 'abc' })).toThrow(/NODE_ENV[\s\S]*PORT/);
  });

  it('returns a frozen object', () => {
    expect(Object.isFrozen(loadConfig({}))).toBe(true);
  });
});
