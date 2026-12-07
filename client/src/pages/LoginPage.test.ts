import { screen } from '@testing-library/vue';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { admin, paged } from '@/test/fixtures';
import { renderApp } from '@/test/render';
import { server } from '@/test/server';

function signedOut(demo: boolean) {
  server.use(
    http.get('/api/auth/me', () => HttpResponse.json({ error: 'Not signed in.' }, { status: 401 })),
    http.post('/api/auth/refresh', () => HttpResponse.json({ error: 'Session expired.' }, { status: 401 })),
    http.get('/api/auth/demo', () =>
      demo
        ? HttpResponse.json({ email: 'admin@example.com', password: 'admin123' })
        : HttpResponse.json({ error: 'Not found.' }, { status: 404 }),
    ),
  );
}

describe('sign-in page', () => {
  it('checks the fields before calling the API', async () => {
    signedOut(false);
    await renderApp('/login');
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Email address'), 'not-an-email');
    await user.click(screen.getByRole('button', { name: /sign in/i }));
    expect(await screen.findByText('Enter a valid email address, like name@example.com.')).toBeTruthy();
    expect(screen.getByText('Enter your password.')).toBeTruthy();
    expect(screen.getByLabelText('Email address').getAttribute('aria-invalid')).toBe('true');
  });

  it("shows the server's error when sign-in fails", async () => {
    signedOut(false);
    server.use(http.post('/api/auth/login', () => HttpResponse.json({ error: 'Incorrect email or password.' }, { status: 401 })));
    await renderApp('/login');
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Email address'), 'admin@example.com');
    await user.type(screen.getByLabelText('Password'), 'wrong');
    await user.click(screen.getByRole('button', { name: /sign in/i }));
    expect(await screen.findByText('Incorrect email or password.')).toBeTruthy();
  });

  it('offers the demo account only when the server enables it, and signs in with it', async () => {
    signedOut(true);
    let body: unknown;
    server.use(
      http.post('/api/auth/login', async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ user: admin });
      }),
      http.get('/api/stats/dashboard', () => HttpResponse.json({ error: 'skip' }, { status: 500 })),
      http.get('/api/stats/badges', () => HttpResponse.json({ pendingOrders: 0 })),
      http.get('/api/orders', () => HttpResponse.json(paged([]))),
    );
    const { router } = await renderApp('/login?redirect=/orders');
    await userEvent.setup().click(await screen.findByRole('button', { name: /try the demo account/i }));
    await screen.findByRole('heading', { name: 'Orders' });
    expect(body).toEqual({ email: 'admin@example.com', password: 'admin123', remember: false });
    expect(router.currentRoute.value.fullPath).toBe('/orders');
  });

  it('hides the demo button when the server has no demo login', async () => {
    signedOut(false);
    await renderApp('/login');
    await screen.findByRole('heading', { name: 'Welcome back' });
    expect(screen.queryByRole('button', { name: /try the demo account/i })).toBeNull();
  });
});
