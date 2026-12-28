import { describe, expect, it } from 'vitest';
import { loadConfig } from '../src/config/index.js';
import { validEnv } from './helpers/env.js';

describe('loadConfig', () => {
  it('applies default values', () => {
    expect(loadConfig(validEnv)).toEqual({
      env: 'development',
      port: 3001,
      bodyLimit: '100kb',
      appOrigin: 'http://localhost:3000',
      session: {
        secret: 'test-session-secret-of-at-least-32-characters',
        ttlMs: 24 * 60 * 60 * 1000,
        secureCookie: false,
      },
      mail: {
        host: '127.0.0.1',
        port: 1025,
        secure: false,
        user: undefined,
        password: undefined,
        from: 'comparateur-croquettes <no-reply@comparateur-croquettes.test>',
      },
      mysql: {
        host: '127.0.0.1',
        port: 3307,
        database: 'comparateur_croquettes',
        user: 'app_user',
        password: 'mysql-secret',
      },
      mongo: {
        host: '127.0.0.1',
        port: 27018,
        database: 'comparateur_croquettes',
        user: 'app_user',
        password: 'mongo-secret',
      },
      opff: {
        baseUrl: 'https://world.openpetfoodfacts.org',
        timeoutMs: 10000,
      },
    });
  });

  it('only accepts an https origin for Open Pet Food Facts', () => {
    expect(loadConfig({ ...validEnv, OPFF_BASE_URL: 'https://world.openpetfoodfacts.org/' }).opff.baseUrl).toBe(
      'https://world.openpetfoodfacts.org',
    );
    expect(() => loadConfig({ ...validEnv, OPFF_BASE_URL: 'http://world.openpetfoodfacts.org' })).toThrow(
      /OPFF_BASE_URL/,
    );
    expect(() => loadConfig({ ...validEnv, OPFF_TIMEOUT_MS: '100' })).toThrow(/OPFF_TIMEOUT_MS/);
  });

  it('reads and converts the environment variables', () => {
    const config = loadConfig({
      ...validEnv,
      NODE_ENV: 'production',
      PORT: '4000',
      BODY_LIMIT: '50kb',
      MYSQL_HOST: 'mysql',
      MYSQL_PORT: '3306',
      MONGO_PORT: '27017',
    });

    expect(config).toMatchObject({ env: 'production', port: 4000, bodyLimit: '50kb' });
    expect(config.mysql).toMatchObject({ host: 'mysql', port: 3306 });
    expect(config.mongo.port).toBe(27017);
  });

  it('accepts an origin and removes a trailing slash', () => {
    expect(loadConfig({ ...validEnv, APP_ORIGIN: 'https://croquettes.example/' }).appOrigin).toBe(
      'https://croquettes.example',
    );
  });

  it.each(['https://croquettes.example/app', 'ftp://croquettes.example', 'localhost:3000'])(
    'refuses an APP_ORIGIN that is not an http(s) origin: %s',
    (value) => {
      expect(() => loadConfig({ ...validEnv, APP_ORIGIN: value })).toThrow(/APP_ORIGIN/);
    },
  );

  it('requires a session secret of at least 32 characters', () => {
    expect(() => loadConfig({ ...validEnv, SESSION_SECRET: undefined })).toThrow(/SESSION_SECRET: Required/);
    expect(() => loadConfig({ ...validEnv, SESSION_SECRET: 'too-short' })).toThrow(/SESSION_SECRET: Must contain/);
  });

  it('sends the session cookie over HTTPS only in production', () => {
    expect(loadConfig({ ...validEnv, NODE_ENV: 'production' }).session.secureCookie).toBe(true);
    expect(loadConfig({ ...validEnv, SESSION_TTL_HOURS: '2' }).session.ttlMs).toBe(2 * 60 * 60 * 1000);
  });

  it('reads the SMTP settings', () => {
    const { mail } = loadConfig({
      ...validEnv,
      SMTP_PORT: '465',
      SMTP_SECURE: 'true',
      SMTP_USER: 'u',
      SMTP_PASSWORD: 'p',
    });

    expect(mail).toMatchObject({ port: 465, secure: true, user: 'u', password: 'p' });
    expect(() => loadConfig({ ...validEnv, SMTP_SECURE: 'yes' })).toThrow(/SMTP_SECURE/);
  });

  it('counts an empty optional value as not set, as Docker Compose passes it', () => {
    const config = loadConfig({ ...validEnv, SMTP_USER: '', SMTP_PASSWORD: '', MYSQL_SSL_CA: '' });

    expect(config.mail).toMatchObject({ user: undefined, password: undefined });
    expect(config.mysql.sslCa).toBeUndefined();
  });

  it('refuses an invalid configuration and lists every invalid variable', () => {
    expect(() => loadConfig({ ...validEnv, NODE_ENV: 'staging', PORT: 'abc' })).toThrow(/NODE_ENV[\s\S]*PORT/);
  });

  it('requires the database credentials', () => {
    expect(() => loadConfig({})).toThrow(
      /MYSQL_APP_USER[\s\S]*MYSQL_APP_PASSWORD[\s\S]*MONGO_APP_USER[\s\S]*MONGO_APP_PASSWORD/,
    );
    expect(() => loadConfig({ ...validEnv, MYSQL_APP_PASSWORD: '' })).toThrow(/MYSQL_APP_PASSWORD: Required/);
  });

  it('never shows a password in the error message', () => {
    let message = '';
    try {
      loadConfig({ ...validEnv, PORT: 'abc' });
    } catch (error) {
      message = error.message;
    }

    expect(message).toContain('PORT');
    expect(message).not.toContain('secret');
  });

  it('returns a frozen object, down to the database settings', () => {
    const config = loadConfig(validEnv);

    expect(Object.isFrozen(config)).toBe(true);
    expect(Object.isFrozen(config.mysql)).toBe(true);
    expect(Object.isFrozen(config.mongo)).toBe(true);
  });
});
