import { Router } from 'express';
import { z } from 'zod';
import type { Prisma } from '../generated/prisma/client.js';
import { prisma } from '../db.js';
import { requireAdmin, requireAuth } from '../auth/middleware.js';
import { idParam, isNotFound, isUniqueError, listQuery, pageInfo } from '../lib/http.js';
import { productCreateSchema, productStatusEnum, productUpdateSchema } from '../shared/schemas.js';

export const productsRouter = Router();
productsRouter.use(requireAuth, requireAdmin);

const productQuery = listQuery.extend({
  status: productStatusEnum.optional(),
  // Optional: products that can be added to a new order (active and in stock).
  sellable: z.enum(['true']).optional(),
});

// Body schemas are shared with the Vue forms (src/shared/schemas.ts).
const createSchema = productCreateSchema;
const updateSchema = productUpdateSchema;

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
