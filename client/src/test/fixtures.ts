import type { OrderSummary, Paged, Product, SessionUser, User } from '@shared/api-types';

export const admin: SessionUser = { id: 1, name: 'Ada Admin', email: 'admin@example.com', role: 'ADMIN' };

export function paged<T>(items: T[], page = 1, pageSize = 10): Paged<T> {
  return { items, total: items.length, page, pageSize, pages: Math.max(1, Math.ceil(items.length / pageSize)) };
}

export const users: User[] = [
  { id: 1, name: 'Ada Admin', email: 'admin@example.com', role: 'ADMIN', status: 'ACTIVE', createdAt: '2026-01-10T10:00:00.000Z', _count: { orders: 0 } },
  { id: 2, name: 'Carl Customer', email: 'carl@example.com', role: 'CUSTOMER', status: 'ACTIVE', createdAt: '2026-03-02T10:00:00.000Z', _count: { orders: 3 } },
];

export const products: Product[] = [
  { id: 10, name: 'Desk Lamp', sku: 'LAMP-1', price: '25.50', stock: 40, status: 'ACTIVE', createdAt: '2026-01-01T00:00:00.000Z', _count: { orderItems: 2 } },
  { id: 11, name: 'Notebook', sku: 'NOTE-1', price: '4.00', stock: 5, status: 'ACTIVE', createdAt: '2026-01-01T00:00:00.000Z', _count: { orderItems: 0 } },
];

export const orders: OrderSummary[] = [
  {
    id: 7,
    number: '#4007',
    status: 'PENDING',
    total: '51.00',
    createdAt: '2026-11-30T09:00:00.000Z',
    customer: { id: 2, name: 'Carl Customer', email: 'carl@example.com' },
    _count: { items: 1 },
  },
];
