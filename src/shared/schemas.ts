// Request schemas shared by the Express API (src/*/routes.ts) and the Vue client (client/src).
// Zod only: no Node or Prisma imports, so the browser bundle can use them. The server always validates again.
import { z } from 'zod';

/** For z.preprocess: treat '' / null as missing so z.coerce.number() doesn't turn it into 0. */
export const blankToUndefined = (v: unknown) => (v === '' || v === null ? undefined : v);

// ---- Auth ----

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(1).max(200),
  remember: z.boolean().optional().default(false),
});
export type LoginInput = z.input<typeof loginSchema>;

// ---- Users ----

export const userRoles = ['ADMIN', 'STAFF', 'CUSTOMER'] as const;
export const userStatuses = ['ACTIVE', 'INACTIVE'] as const;
export const userRoleEnum = z.enum(userRoles);
export const userStatusEnum = z.enum(userStatuses);
export type UserRole = z.infer<typeof userRoleEnum>;
export type UserStatus = z.infer<typeof userStatusEnum>;

// No defaults here: in Zod 4, .partial() keeps defaults, which would overwrite fields on PATCH.
export const userFields = z.object({
  name: z.string().trim().min(1, 'Enter a name.').max(100),
  email: z.string().trim().toLowerCase().email('Enter a valid email address.').max(254),
  role: userRoleEnum,
  status: userStatusEnum,
  // Optional: only users with a password can sign in (and only admins are allowed to).
  password: z.string().min(8, 'Use at least 8 characters.').max(200).optional(),
});
export const userCreateSchema = userFields.extend({
  role: userRoleEnum.default('CUSTOMER'),
  status: userStatusEnum.default('ACTIVE'),
});
export const userUpdateSchema = userFields.partial();
export type UserInput = z.input<typeof userFields>;

// ---- Products ----

export const productStatuses = ['ACTIVE', 'DRAFT', 'ARCHIVED'] as const;
export const productStatusEnum = z.enum(productStatuses);
export type ProductStatus = z.infer<typeof productStatusEnum>;

// No defaults here (Zod 4 .partial() keeps defaults); create adds them.
export const productFields = z.object({
  name: z.string().trim().min(1, 'Enter a name.').max(120),
  sku: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9-]{2,32}$/, 'Use 2-32 letters, digits or dashes.'),
  // Form fields arrive as strings; a blank field must not coerce to 0.
  price: z.preprocess(
    blankToUndefined,
    z.coerce
      .number('Enter a price.')
      .min(0, 'Price cannot be negative.')
      .max(1_000_000)
      .refine((n) => Math.abs(n * 100 - Math.round(n * 100)) < 1e-6, 'Use at most 2 decimals.'),
  ),
  stock: z.preprocess(
    blankToUndefined,
    z.coerce
      .number('Enter the stock.')
      .int('Stock must be a whole number.')
      .min(0, 'Stock cannot be negative.')
      .max(1_000_000),
  ),
  status: productStatusEnum,
});
export const productCreateSchema = productFields.extend({
  stock: productFields.shape.stock.default(0),
  status: productStatusEnum.default('ACTIVE'),
});
export const productUpdateSchema = productFields.partial();

// ---- Orders ----

export const orderStatuses = ['PENDING', 'PAID', 'SHIPPED', 'CANCELLED'] as const;
export const orderStatusEnum = z.enum(orderStatuses);
export type OrderStatus = z.infer<typeof orderStatusEnum>;

/** A new order starts open: creating one as SHIPPED or CANCELLED would skip the stock/restock rules. */
export const newOrderStatusEnum = z.enum(['PENDING', 'PAID'], 'Choose Pending or Paid.');

export const orderCreateSchema = z.object({
  customerId: z.coerce.number('Choose a customer.').int().positive('Choose a customer.'),
  status: newOrderStatusEnum.default('PENDING'),
  items: z
    .array(
      z.object({
        productId: z.coerce.number().int().positive(),
        quantity: z.coerce.number().int('Use whole numbers.').min(1, 'At least 1.').max(1000),
      }),
    )
    .min(1, 'Add at least one product.')
    .max(50),
});
export const orderUpdateSchema = z.object({ status: orderStatusEnum });

/** Per-field messages in the shape the API sends (`{ fields: { name: ['…'] } }`). */
export type FieldErrors = Record<string, string[] | undefined>;

/** Validates on the client with the shared schema; returns the API's field-error shape, or null if valid. */
export function fieldErrorsOf(schema: z.ZodType, data: unknown): FieldErrors | null {
  const result = schema.safeParse(data);
  return result.success ? null : (z.flattenError(result.error).fieldErrors as FieldErrors);
}
