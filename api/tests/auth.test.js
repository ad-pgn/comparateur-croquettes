import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { closeSession, createSessionMiddleware, openSession, SESSION_COOKIE } from '../src/auth/sessions.js';
import { createErrorHandler } from '../src/middlewares/errorHandler.js';
import { requireAuth, requireRole } from '../src/middlewares/requireAuth.js';

const sessionConfig = { secret: 'test-session-secret-of-at-least-32-characters', ttlMs: 60_000, secureCookie: false };

/** Application with test routes: log in with a given role, log out, and two protected routes. */
function buildApp({ config = sessionConfig, trustProxy = false } = {}) {
  const app = express();
  if (trustProxy) {
    app.set('trust proxy', 1);
  }
  app.use(express.json());
  app.use(createSessionMiddleware({ config }));
  app.post('/login', async (req, res) => {
    await openSession(req, { id: 7, role: req.body.role });
    res.status(204).end();
  });
  app.post('/logout', async (req, res) => {
    await closeSession(req, res);
    res.status(204).end();
  });
  app.get('/member', requireAuth, (req, res) => res.json({ user: req.session.user }));
  app.get('/admin', requireRole('admin'), (req, res) => res.json({ ok: true }));
  app.use(createErrorHandler({ logger: { error: vi.fn() } }));
  return app;
}

/** Value of the session cookie in a response, or undefined. */
function sessionCookie(response) {
  return response.headers['set-cookie']?.find((cookie) => cookie.startsWith(`${SESSION_COOKIE}=`));
}

describe('Access control', () => {
  it('answers 401 on a protected route without session', async () => {
    const app = buildApp();

    expect((await request(app).get('/member')).status).toBe(401);
    expect((await request(app).get('/admin')).body.code).toBe('UNAUTHORIZED');
  });

  it('lets a member through requireAuth and refuses the admin route with 403', async () => {
    const agent = request.agent(buildApp());
    await agent.post('/login').send({ role: 'member' });

    const member = await agent.get('/member');
    const admin = await agent.get('/admin');

    expect(member.status).toBe(200);
    expect(member.body.user).toEqual({ id: 7, role: 'member' });
    expect(admin.status).toBe(403);
    expect(admin.body.code).toBe('FORBIDDEN');
  });

  it('lets an administrator through requireRole("admin")', async () => {
    const agent = request.agent(buildApp());
    await agent.post('/login').send({ role: 'admin' });

    expect((await agent.get('/admin')).status).toBe(200);
  });
});

describe('Session cookie', () => {
  it('sends no cookie to an anonymous visitor', async () => {
    const response = await request(buildApp()).get('/member');

    expect(sessionCookie(response)).toBeUndefined();
  });

  it('is HttpOnly and SameSite=Lax, without Secure outside production', async () => {
    const cookie = sessionCookie(await request(buildApp()).post('/login').send({ role: 'member' }));

    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Lax/);
    expect(cookie).not.toMatch(/Secure/);
  });

  it('is Secure in production, behind the HTTPS reverse proxy', async () => {
    const app = buildApp({ config: { ...sessionConfig, secureCookie: true }, trustProxy: true });

    const response = await request(app).post('/login').set('X-Forwarded-Proto', 'https').send({ role: 'member' });

    expect(sessionCookie(response)).toMatch(/Secure/);
  });

  it('gets a new session id at login (protection against session fixation)', async () => {
    const agent = request.agent(buildApp());
    const first = sessionCookie(await agent.post('/login').send({ role: 'member' }));
    const second = sessionCookie(await agent.post('/login').send({ role: 'member' }));

    expect(first).toBeDefined();
    expect(second).toBeDefined();
    expect(second.split(';')[0]).not.toBe(first.split(';')[0]);
  });

  it('is removed at logout, and the old session id no longer gives access', async () => {
    const app = buildApp();
    const cookie = sessionCookie(await request(app).post('/login').send({ role: 'member' })).split(';')[0];

    const logout = await request(app).post('/logout').set('Cookie', cookie);
    const afterLogout = await request(app).get('/member').set('Cookie', cookie);

    expect(sessionCookie(logout)).toMatch(/Expires=Thu, 01 Jan 1970/);
    expect(afterLogout.status).toBe(401);
  });
});
