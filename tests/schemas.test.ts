// Shared request schemas (src/shared/schemas.ts), used by the API routes and the Vue forms.
import { describe, expect, it } from 'vitest';
import { orderCreateSchema, productUpdateSchema } from '../src/shared/schemas.js';

const line = { productId: 1, quantity: 2 };

describe('orderCreateSchema', () => {
  it('accepts new orders as pending (default) or paid', () => {
    expect(orderCreateSchema.parse({ customerId: 3, items: [line] }).status).toBe('PENDING');
    expect(orderCreateSchema.parse({ customerId: 3, status: 'PAID', items: [line] }).status).toBe('PAID');
  });

  it('rejects creating an order as cancelled or shipped', () => {
    for (const status of ['CANCELLED', 'SHIPPED']) {
      const result = orderCreateSchema.safeParse({ customerId: 3, status, items: [line] });
      expect(result.success).toBe(false);
      expect(result.error?.issues[0]?.path).toEqual(['status']);
    }
  });
});

describe('productUpdateSchema', () => {
  it('accepts a partial update without filling in defaults', () => {
    expect(productUpdateSchema.parse({ name: 'Lamp' })).toEqual({ name: 'Lamp' });
  });
});
