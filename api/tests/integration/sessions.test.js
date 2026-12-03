import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { SessionStore } from '../../src/auth/SessionStore.js';
import { openDatabases } from './databases.js';

const databases = openDatabases();
const { models } = databases;
const TTL = 60 * 60 * 1000;

/** Promise version of the callback methods of the store. */
const call = (store, method, ...args) =>
  new Promise((resolve, reject) => store[method](...args, (error, value) => (error ? reject(error) : resolve(value))));

/** Session data as written by express-session. */
const sessionData = (user, expires = new Date(Date.now() + TTL)) => ({
  cookie: { originalMaxAge: TTL, expires: expires.toISOString(), httpOnly: true, path: '/', sameSite: 'lax' },
  ...(user ? { user } : {}),
});

let member;
const createdIds = [];

beforeAll(async () => {
  member = await models.UserAccount.create({
    email: `session-test-${Date.now()}@example.test`,
    passwordHash: 'not-a-real-hash',
    privacyAcceptedAt: new Date(),
  });
});

afterAll(async () => {
  await models.Session.destroy({ where: { sessionId: createdIds } });
  // Deleting the account also deletes its sessions (ON DELETE CASCADE).
  await member?.destroy();
  await databases.close();
});

/** New session id, deleted after the tests. */
function newId(label) {
  const id = `test-${label}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  createdIds.push(id);
  return id;
}

describe('SessionStore (MySQL)', () => {
  it('stores a session and reads it back, from another store instance (survives a restart)', async () => {
    const id = newId('restart');
    await call(new SessionStore({ models, ttlMs: TTL }), 'set', id, sessionData({ id: member.id, role: 'member' }));

    const data = await call(new SessionStore({ models, ttlMs: TTL }), 'get', id);
    const row = await models.Session.findByPk(id);

    expect(data.user).toEqual({ id: member.id, role: 'member' });
    expect(row.userAccountId).toBe(member.id);
  });

  it('replaces a session with the same id', async () => {
    const store = new SessionStore({ models, ttlMs: TTL });
    const id = newId('replace');
    await call(store, 'set', id, sessionData(null));
    await call(store, 'set', id, sessionData({ id: member.id, role: 'member' }));

    expect((await call(store, 'get', id)).user.id).toBe(member.id);
    expect(await models.Session.count({ where: { sessionId: id } })).toBe(1);
  });

  it('reports an expired session as missing and deletes it', async () => {
    const store = new SessionStore({ models, ttlMs: TTL });
    const id = newId('expired');
    await call(store, 'set', id, sessionData(null, new Date(Date.now() - 1000)));

    expect(await call(store, 'get', id)).toBeNull();
    expect(await models.Session.findByPk(id)).toBeNull();
  });

  it('extends the expiry date with touch', async () => {
    const store = new SessionStore({ models, ttlMs: TTL });
    const id = newId('touch');
    await call(store, 'set', id, sessionData(null, new Date(Date.now() + 1000)));

    const later = new Date(Date.now() + 2 * TTL);
    await call(store, 'touch', id, sessionData(null, later));

    expect((await models.Session.findByPk(id)).expiresAt.getTime()).toBe(Math.floor(later.getTime() / 1000) * 1000);
  });

  it('deletes a session with destroy', async () => {
    const store = new SessionStore({ models, ttlMs: TTL });
    const id = newId('destroy');
    await call(store, 'set', id, sessionData(null));

    await call(store, 'destroy', id);

    expect(await call(store, 'get', id)).toBeNull();
  });

  it('closes every session of a member, except the current one if asked', async () => {
    const store = new SessionStore({ models, ttlMs: TTL });
    const user = { id: member.id, role: 'member' };
    const [current, other1, other2] = [newId('current'), newId('other'), newId('other')];
    // Start from a member without sessions (previous tests opened some).
    await store.destroyAllForUser(member.id);
    for (const id of [current, other1, other2]) {
      await call(store, 'set', id, sessionData(user));
    }

    const closed = await store.destroyAllForUser(member.id, { exceptSessionId: current });

    expect(closed).toBe(2);
    expect(await call(store, 'get', current)).not.toBeNull();
    expect(await store.destroyAllForUser(member.id)).toBe(1);
  });

  it('deletes expired sessions with clearExpired, and only them', async () => {
    const store = new SessionStore({ models, ttlMs: TTL });
    const [expired, active] = [newId('old'), newId('active')];
    await call(store, 'set', expired, sessionData(null, new Date(Date.now() - 1000)));
    await call(store, 'set', active, sessionData(null));

    await store.clearExpired();

    expect(await models.Session.findByPk(expired)).toBeNull();
    expect(await models.Session.findByPk(active)).not.toBeNull();
  });
});
