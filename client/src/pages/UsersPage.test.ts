import { screen, waitFor, within } from '@testing-library/vue';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { admin, paged, users } from '@/test/fixtures';
import { renderApp } from '@/test/render';
import { server } from '@/test/server';

/** Signed in as admin; records the query string of every list request. */
function signedIn() {
  const queries: URLSearchParams[] = [];
  server.use(
    http.get('/api/auth/me', () => HttpResponse.json({ user: admin })),
    http.get('/api/stats/badges', () => HttpResponse.json({ pendingOrders: 2 })),
    http.get('/api/users', ({ request }) => {
      const params = new URL(request.url).searchParams;
      queries.push(params);
      const search = params.get('search')?.toLowerCase();
      return HttpResponse.json(paged(search ? users.filter((u) => u.name.toLowerCase().includes(search)) : users));
    }),
  );
  return queries;
}

describe('users page', () => {
  it('lists users, marks the signed-in admin and shows the pending badge', async () => {
    signedIn();
    await renderApp('/users');
    const table = await screen.findByRole('table', { name: 'Users' });
    expect(await within(table).findByText('Carl Customer')).toBeTruthy();
    expect(within(table).getByText('(you)')).toBeTruthy();
    // No delete button for yourself.
    expect(within(table).queryByRole('button', { name: 'Delete Ada Admin' })).toBeNull();
    expect(within(table).getByRole('button', { name: 'Delete Carl Customer' })).toBeTruthy();
    expect(await screen.findByText('2')).toBeTruthy();
  });

  it('searches and filters through the API', async () => {
    const queries = signedIn();
    await renderApp('/users');
    const user = userEvent.setup();
    await screen.findByText('Carl Customer');
    await user.type(screen.getByLabelText('Search by name or email'), 'carl');
    await waitFor(() => expect(queries.at(-1)?.get('search')).toBe('carl'));
    const table = screen.getByRole('table', { name: 'Users' });
    await waitFor(() => expect(within(table).queryByText('Ada Admin')).toBeNull());
    await user.selectOptions(within(screen.getByRole('search')).getByLabelText('Role'), 'CUSTOMER');
    await waitFor(() => expect(queries.at(-1)?.get('role')).toBe('CUSTOMER'));
    expect(queries.at(-1)?.get('page')).toBe('1');
  });

  it('validates the form with the shared schema, then shows server field errors', async () => {
    signedIn();
    let posts = 0;
    server.use(
      http.post('/api/users', () => {
        posts++;
        return HttpResponse.json({ error: 'A user with this email already exists.', fields: { email: ['Already in use.'] } }, { status: 409 });
      }),
    );
    await renderApp('/users');
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Add user' }));
    const dialog = screen.getByRole('dialog', { name: 'Add user' });

    await user.type(within(dialog).getByLabelText('Email'), 'nope');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(await within(dialog).findByText('Enter a name.')).toBeTruthy();
    expect(within(dialog).getByText('Enter a valid email address.')).toBeTruthy();
    expect(posts).toBe(0);

    await user.type(within(dialog).getByLabelText('Name'), 'Carl Again');
    await user.clear(within(dialog).getByLabelText('Email'));
    await user.type(within(dialog).getByLabelText('Email'), 'carl@example.com');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(await within(dialog).findByText('Already in use.')).toBeTruthy();
    expect(within(dialog).getByRole('alert').textContent).toContain('A user with this email already exists.');
    expect(posts).toBe(1);
  });

  it('deletes a user after confirmation', async () => {
    signedIn();
    let deleted: string | undefined;
    server.use(
      http.delete('/api/users/:id', ({ params }) => {
        deleted = String(params.id);
        return new HttpResponse(null, { status: 204 });
      }),
    );
    await renderApp('/users');
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Delete Carl Customer' }));
    const confirmDialog = screen.getByRole('dialog', { name: 'Delete user?' });
    expect(within(confirmDialog).getByText('Carl Customer will be permanently deleted.')).toBeTruthy();
    await user.click(within(confirmDialog).getByRole('button', { name: 'Delete' }));
    expect(await screen.findByText('User deleted.')).toBeTruthy();
    expect(deleted).toBe('2');
  });
});
