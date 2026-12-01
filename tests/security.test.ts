// Security middleware tests: headers, CSRF and rate limiting. None of them reach the database.
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

let server: Server;
let base: string;

async function start() {
  process.env.JWT_SECRET ??= 'test-secret-for-vitest-only-0123456789abcdef';
  process.env.DATABASE_URL ??= 'postgresql://unused:unused@127.0.0.1:1/unused';
  const { createApp } = await import('../src/app.js');
  const s = createApp().listen(0);
  await new Promise((resolve) => s.once('listening', resolve));
  return { s, url: `http://127.0.0.1:${(s.address() as AddressInfo).port}` };
}

const stop = (s: Server) => new Promise<void>((resolve) => s.close(() => resolve()));

beforeAll(async () => {
  ({ s: server, url: base } = await start());
});

afterAll(() => stop(server));

// Tokens must look like the ones the server issues: 43 base64url characters.
const TOKEN = 'a'.repeat(43);
const valid = { cookie: `csrf_token=${TOKEN}`, 'X-CSRF-Token': TOKEN };

const send = (url: string, method: string, headers: Record<string, string> = {}) =>
  fetch(url, { method, headers: { 'Content-Type': 'application/json', ...headers }, body: '{}' });
const post = (path: string, headers: Record<string, string> = {}) => send(base + path, 'POST', headers);

describe('security headers', () => {
  it('sends helmet headers and a CSP on pages and API', async () => {
    for (const path of ['/index.html', '/api/health']) {
      const res = await fetch(base + path);
      expect(res.headers.get('content-security-policy')).toContain("default-src 'self'");
      expect(res.headers.get('content-security-policy')).toContain("frame-ancestors 'none'");
      expect(res.headers.get('x-content-type-options')).toBe('nosniff');
      expect(res.headers.get('x-powered-by')).toBeNull();
    }
  });

  it('marks API responses no-store but not static pages', async () => {
    expect((await fetch(`${base}/api/health`)).headers.get('cache-control')).toBe('no-store');
    expect((await fetch(`${base}/api/nope`)).headers.get('cache-control')).toBe('no-store');
    expect((await fetch(`${base}/index.html`)).headers.get('cache-control')).not.toBe('no-store');
  });
});

describe('csrf', () => {
  it('sets a csrf_token cookie on first visit', async () => {
    const res = await fetch(`${base}/index.html`);
    expect(res.headers.get('set-cookie')).toMatch(/csrf_token=[A-Za-z0-9_-]{43}/);
  });

  it('replaces a planted cookie that is not in the issued format', async () => {
    const res = await fetch(`${base}/index.html`, { headers: { cookie: 'csrf_token=planted' } });
    expect(res.headers.get('set-cookie')).toMatch(/csrf_token=[A-Za-z0-9_-]{43}/);
    // A planted value plus a matching header must not pass.
    const post403 = await post('/api/auth/login', { cookie: 'csrf_token=planted', 'X-CSRF-Token': 'planted' });
    expect(post403.status).toBe(403);
  });

  it('keeps a valid cookie instead of reissuing it', async () => {
    const res = await fetch(`${base}/index.html`, { headers: { cookie: `csrf_token=${TOKEN}` } });
    expect(res.headers.get('set-cookie')).toBeNull();
  });

  it('rejects state-changing requests without a token', async () => {
    expect((await post('/api/auth/login')).status).toBe(403);
    expect((await post('/api/users')).status).toBe(403);
  });

  it.each(['POST', 'PUT', 'PATCH', 'DELETE'])('rejects %s without a token', async (method) => {
    expect((await send(`${base}/api/users/1`, method)).status).toBe(403);
  });

  it.each(['POST', 'PUT', 'PATCH', 'DELETE'])('%s with a valid token passes the CSRF check', async (method) => {
    // 401 (not signed in) or 404/405-style routing results prove the CSRF layer let it through.
    expect((await send(`${base}/api/users/1`, method, valid)).status).not.toBe(403);
  });

  it('rejects a header that does not match the cookie', async () => {
    const res = await post('/api/auth/login', { cookie: `csrf_token=${TOKEN}`, 'X-CSRF-Token': 'b'.repeat(43) });
    expect(res.status).toBe(403);
  });

  it('rejects a header of a different length than the cookie', async () => {
    const res = await post('/api/auth/login', { cookie: `csrf_token=${TOKEN}`, 'X-CSRF-Token': 'a'.repeat(10) });
    expect(res.status).toBe(403);
  });

  it('rejects a cross-site Origin even with a valid token', async () => {
    const res = await post('/api/auth/login', { ...valid, Origin: 'https://evil.example' });
    expect(res.status).toBe(403);
  });

  it('rejects Origin: null even with a valid token', async () => {
    expect((await post('/api/auth/login', { ...valid, Origin: 'null' })).status).toBe(403);
  });

  it.each(['cross-site', 'same-site'])('rejects Sec-Fetch-Site: %s even with a valid token', async (site) => {
    expect((await post('/api/auth/login', { ...valid, 'Sec-Fetch-Site': site })).status).toBe(403);
  });

  it('lets a valid token and same-origin Origin through to validation', async () => {
    const res = await post('/api/auth/login', { ...valid, Origin: base, 'Sec-Fetch-Site': 'same-origin' });
    expect(res.status).toBe(400); // reaches the route; empty body fails Zod
  });

  it('does not require a token for GET', async () => {
    expect((await fetch(`${base}/api/health`)).status).toBe(200);
  });
});

describe('rate limiting', () => {
  // Each test uses its own app instance: limiters count every request, including earlier tests'.
  async function withApp(fn: (url: string) => Promise<void>) {
    const { s, url } = await start();
    try {
      await fn(url);
    } finally {
      await stop(s);
    }
  }

  it('throttles sign-in attempts with a JSON 429', () =>
    withApp(async (url) => {
      const attempt = () => send(`${url}/api/auth/login`, 'POST', valid);
      const statuses: number[] = [];
      for (let i = 0; i < 12; i++) statuses.push((await attempt()).status);
      expect(statuses.slice(0, 10).every((s) => s === 400)).toBe(true);
      expect(statuses.slice(10)).toEqual([429, 429]);
      expect(await (await attempt()).json()).toHaveProperty('error');
    }));

  it('throttles refresh after 30 requests a minute', () =>
    withApp(async (url) => {
      const statuses: number[] = [];
      for (let i = 0; i < 32; i++) statuses.push((await send(`${url}/api/auth/refresh`, 'POST', valid)).status);
      expect(statuses.slice(0, 30).every((s) => s === 401)).toBe(true);
      expect(statuses.slice(30)).toEqual([429, 429]);
    }));

  it('throttles the whole API after 300 requests a minute, even for 404s', () =>
    withApp(async (url) => {
      let last = 0;
      for (let i = 0; i < 301; i++) last = (await fetch(`${url}/api/health`)).status;
      expect(last).toBe(429);
    }));

  it('counts malformed bodies, which are rejected before the route', () =>
    withApp(async (url) => {
      const bad = () =>
        fetch(`${url}/api/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...valid },
          body: '{not json',
        });
      const statuses: number[] = [];
      for (let i = 0; i < 11; i++) statuses.push((await bad()).status);
      expect(statuses[10]).toBe(429);
    }));
});
