import { z } from 'zod';
import { Prisma } from '../generated/prisma/client.js';

/** Prisma: unique constraint violated (e.g. duplicate email or SKU). */
export function isUniqueError(err: unknown) {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002';
}

/** Prisma: record to update/delete does not exist. */
export function isNotFound(err: unknown) {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2025';
}

/** For z.preprocess: treat '' / null as missing so z.coerce.number() doesn't turn it into 0. */
export const blankToUndefined = (v: unknown) => (v === '' || v === null ? undefined : v);

/** Route param `:id` → positive integer. */
export const idParam = z.coerce.number().int().positive();

/** Common list query: ?search=&page=&pageSize= (entity routers extend it with their filters). */
export const listQuery = z.object({
  search: z.string().trim().max(100).optional().transform((s) => s || undefined),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(10),
});

export function pageInfo(total: number, page: number, pageSize: number) {
  return { total, page, pageSize, pages: Math.max(1, Math.ceil(total / pageSize)) };
}
