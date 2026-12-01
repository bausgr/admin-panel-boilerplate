// HTTP-level tests that never reach the database: they cover routing, the auth guard and
// request validation, which all reject before any query runs.
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

let server: Server;
let base: string;

beforeAll(async () => {
  process.env.JWT_SECRET ??= 'test-secret-for-vitest-only-0123456789abcdef';
  // A placeholder URL is enough: these requests are rejected before any query.
  process.env.DATABASE_URL ??= 'postgresql://unused:unused@127.0.0.1:1/unused';
  const { createApp } = await import('../src/app.js');
  server = createApp().listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(() => new Promise<void>((resolve) => server.close(() => resolve())));

describe('routing', () => {
  it('serves the health check', async () => {
    const res = await fetch(`${base}/api/health`);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: 'ok' });
  });

  it('answers unknown API routes with JSON 404', async () => {
    const res = await fetch(`${base}/api/does-not-exist`);
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: 'Not found.' });
  });

  it('serves the sign-in page', async () => {
    const res = await fetch(`${base}/`);
    expect(res.status).toBe(200);
    expect(await res.text()).toContain('/api/auth/login');
  });
});

// State-changing requests need the CSRF cookie and matching header (see security.test.ts).
const TOKEN = 'a'.repeat(43);
const csrf = { cookie: `csrf_token=${TOKEN}`, 'X-CSRF-Token': TOKEN };

describe('auth guard', () => {
  const protectedRoutes: [string, string][] = [
    ['GET', '/api/auth/me'],
    ['GET', '/api/users'],
    ['POST', '/api/users'],
    ['PATCH', '/api/users/1'],
    ['DELETE', '/api/users/1'],
    ['GET', '/api/products'],
    ['POST', '/api/products'],
    ['GET', '/api/orders'],
    ['POST', '/api/orders'],
    ['DELETE', '/api/orders/1'],
    ['GET', '/api/stats/dashboard'],
    ['GET', '/api/stats/badges'],
  ];

  it.each(protectedRoutes)('%s %s needs a session', async (method, path) => {
    const res = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json', ...csrf }, body: method === 'GET' ? undefined : '{}' });
    expect(res.status).toBe(401);
  });

  it('rejects a forged access token cookie', async () => {
    const res = await fetch(`${base}/api/users`, { headers: { cookie: 'access_token=eyJhbGciOiJub25lIn0.eyJzdWIiOiIxIn0.' } });
    expect(res.status).toBe(401);
  });

  it('refresh without a cookie fails cleanly', async () => {
    const res = await fetch(`${base}/api/auth/refresh`, { method: 'POST', headers: csrf });
    expect(res.status).toBe(401);
  });
});

describe('login validation', () => {
  const login = (body: string) =>
    fetch(`${base}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...csrf }, body });

  it('rejects malformed JSON with 400, not 500', async () => {
    const res = await login('{not json');
    expect(res.status).toBe(400);
  });

  it('rejects missing or invalid fields with 400', async () => {
    expect((await login('{}')).status).toBe(400);
    expect((await login(JSON.stringify({ email: 'not-an-email', password: 'x' }))).status).toBe(400);
    expect((await login(JSON.stringify({ email: 'a@example.com', password: '' }))).status).toBe(400);
  });
});
