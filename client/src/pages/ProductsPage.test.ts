import { screen, waitFor, within } from '@testing-library/vue';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { admin, paged, products } from '@/test/fixtures';
import { renderApp } from '@/test/render';
import { server } from '@/test/server';

function signedIn() {
  server.use(
    http.get('/api/auth/me', () => HttpResponse.json({ user: admin })),
    http.get('/api/stats/badges', () => HttpResponse.json({ pendingOrders: 0 })),
    http.get('/api/products', () => HttpResponse.json(paged(products))),
  );
}

describe('products page', () => {
  it('shows prices and flags low stock', async () => {
    signedIn();
    await renderApp('/products');
    const table = await screen.findByRole('table', { name: 'Products' });
    const notebook = (await within(table).findByText('Notebook')).closest('tr')!;
    expect(within(notebook).getByText('$4.00')).toBeTruthy();
    expect(within(notebook).getByText('(low)')).toBeTruthy();
  });

  it('sends only the changed fields when editing, so stock changed by orders is not overwritten', async () => {
    signedIn();
    let body: unknown;
    server.use(
      http.patch('/api/products/:id', async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ ...products[0], price: '27.00' });
      }),
    );
    await renderApp('/products');
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Edit Desk Lamp' }));
    const dialog = screen.getByRole('dialog', { name: 'Edit product' });
    expect((within(dialog).getByLabelText('Stock') as HTMLInputElement).value).toBe('40');

    const price = within(dialog).getByLabelText('Price (USD)');
    await user.clear(price);
    await user.type(price, '27');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Product updated.')).toBeTruthy();
    expect(body).toEqual({ price: 27 });
  });

  it('keeps an error message on screen until it is dismissed', async () => {
    signedIn();
    server.use(
      http.delete('/api/products/:id', () =>
        HttpResponse.json({ error: 'This product is in 2 order line(s). Archive it instead.' }, { status: 409 }),
      ),
    );
    await renderApp('/products');
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Delete Desk Lamp' }));
    await user.click(within(screen.getByRole('dialog', { name: 'Delete product?' })).getByRole('button', { name: 'Delete' }));

    const alert = await screen.findByRole('alert');
    await waitFor(() => expect(alert.textContent).toContain('Archive it instead.'));
    await user.click(within(alert).getByRole('button', { name: 'Dismiss message' }));
    expect(alert.textContent).not.toContain('Archive it instead.');
  });
});
