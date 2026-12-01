import { Router } from 'express';
import { z } from 'zod';
import type { Prisma } from '../generated/prisma/client.js';
import { prisma } from '../db.js';
import { requireAdmin, requireAuth } from '../auth/middleware.js';
import { blankToUndefined, idParam, isNotFound, isUniqueError, listQuery, pageInfo } from '../lib/http.js';

export const productsRouter = Router();
productsRouter.use(requireAuth, requireAdmin);

const statusEnum = z.enum(['ACTIVE', 'DRAFT', 'ARCHIVED']);

const productQuery = listQuery.extend({
  status: statusEnum.optional(),
  // Optional: products that can be added to a new order (active and in stock).
  sellable: z.enum(['true']).optional(),
});

// No defaults here (Zod 4 .partial() keeps defaults); create adds them.
const productFields = z.object({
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
    z.coerce.number('Enter the stock.').int('Stock must be a whole number.').min(0, 'Stock cannot be negative.').max(1_000_000),
  ),
  status: statusEnum,
});
const createSchema = productFields.extend({
  stock: productFields.shape.stock.default(0),
  status: statusEnum.default('ACTIVE'),
});
const updateSchema = productFields.partial();

const select = {
  id: true,
  name: true,
  sku: true,
  price: true,
  stock: true,
  status: true,
  createdAt: true,
  _count: { select: { orderItems: true } },
} satisfies Prisma.ProductSelect;

productsRouter.get('/', async (req, res) => {
  const q = productQuery.safeParse(req.query);
  if (!q.success) {
    res.status(400).json({ error: 'Invalid filters.' });
    return;
  }
  const { search, status, sellable, page, pageSize } = q.data;
  const where: Prisma.ProductWhereInput = {
    status: sellable ? 'ACTIVE' : status,
    ...(sellable && { stock: { gt: 0 } }),
    ...(search && {
      OR: [
        { name: { contains: search, mode: 'insensitive' } },
        { sku: { contains: search, mode: 'insensitive' } },
      ],
    }),
  };
  const [total, items] = await prisma.$transaction([
    prisma.product.count({ where }),
    prisma.product.findMany({
      where,
      select,
      orderBy: sellable ? { name: 'asc' } : { createdAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);
  res.json({ items, ...pageInfo(total, page, pageSize) });
});

productsRouter.get('/:id', async (req, res) => {
  const id = idParam.safeParse(req.params.id);
  const product = id.success ? await prisma.product.findUnique({ where: { id: id.data }, select }) : null;
  if (!product) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }
  res.json(product);
});

productsRouter.post('/', async (req, res) => {
  const body = createSchema.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: 'Please check the form.', fields: z.flattenError(body.error).fieldErrors });
    return;
  }
  try {
    const product = await prisma.product.create({ data: body.data, select });
    res.status(201).json(product);
  } catch (err) {
    if (isUniqueError(err)) {
      res.status(409).json({ error: 'A product with this SKU already exists.', fields: { sku: ['Already in use.'] } });
      return;
    }
    throw err;
  }
});

productsRouter.patch('/:id', async (req, res) => {
  const id = idParam.safeParse(req.params.id);
  const body = updateSchema.safeParse(req.body);
  if (!id.success || !body.success) {
    res.status(400).json({
      error: 'Please check the form.',
      fields: body.success ? undefined : z.flattenError(body.error).fieldErrors,
    });
    return;
  }
  try {
    const product = await prisma.product.update({ where: { id: id.data }, data: body.data, select });
    res.json(product);
  } catch (err) {
    if (isNotFound(err)) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    if (isUniqueError(err)) {
      res.status(409).json({ error: 'A product with this SKU already exists.', fields: { sku: ['Already in use.'] } });
      return;
    }
    throw err;
  }
});

productsRouter.delete('/:id', async (req, res) => {
  const id = idParam.safeParse(req.params.id);
  if (!id.success) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }
  const used = await prisma.orderItem.count({ where: { productId: id.data } });
  if (used > 0) {
    res.status(409).json({ error: `This product is in ${used} order line(s). Archive it instead.` });
    return;
  }
  try {
    await prisma.product.delete({ where: { id: id.data } });
    res.status(204).end();
  } catch (err) {
    if (isNotFound(err)) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    throw err;
  }
});
