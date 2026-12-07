import { screen } from '@testing-library/vue';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { safeRedirect } from './router';
import { admin, paged } from './test/fixtures';
import { renderApp } from './test/render';
import { server } from './test/server';

const signedOut = [
  http.get('/api/auth/me', () => HttpResponse.json({ error: 'Not signed in.' }, { status: 401 })),
  http.post('/api/auth/refresh', () => HttpResponse.json({ error: 'Session expired.' }, { status: 401 })),
  http.get('/api/auth/demo', () => HttpResponse.json({ error: 'Not found.' }, { status: 404 })),
];

describe('auth guard', () => {
  it('sends signed-out visitors to sign-in and remembers where they were going', async () => {
    server.use(...signedOut);
    const { router } = await renderApp('/users?role=ADMIN');
    expect(router.currentRoute.value.name).toBe('login');
    expect(router.currentRoute.value.query.redirect).toBe('/users?role=ADMIN');
    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeTruthy();
  });

  it('sends signed-in admins away from the sign-in page', async () => {
    server.use(
      http.get('/api/auth/me', () => HttpResponse.json({ user: admin })),
      http.get('/api/stats/badges', () => HttpResponse.json({ pendingOrders: 0 })),
      http.get('/api/users', () => HttpResponse.json(paged([]))),
    );
    const { router } = await renderApp('/login?redirect=/users');
    expect(router.currentRoute.value.fullPath).toBe('/users');
  });

  it('keeps old .html links working', async () => {
    server.use(
      http.get('/api/auth/me', () => HttpResponse.json({ user: admin })),
      http.get('/api/stats/badges', () => HttpResponse.json({ pendingOrders: 0 })),
      http.get('/api/orders', () => HttpResponse.json(paged([]))),
    );
    const { router } = await renderApp('/orders.html?status=PENDING');
    expect(router.currentRoute.value.fullPath).toBe('/orders?status=PENDING');
  });
});

describe('safeRedirect', () => {
  it('only allows paths inside the app', () => {
    expect(safeRedirect('/orders?status=PAID')).toBe('/orders?status=PAID');
    expect(safeRedirect('//evil.example/')).toBe('/');
    expect(safeRedirect('/\\evil.example')).toBe('/');
    expect(safeRedirect('https://evil.example/')).toBe('/');
    expect(safeRedirect(['/users'])).toBe('/');
  });
});
