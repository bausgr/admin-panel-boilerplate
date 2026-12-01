import { Router } from 'express';
import { Prisma } from '../generated/prisma/client.js';
import { prisma } from '../db.js';
import { requireAdmin, requireAuth } from '../auth/middleware.js';

export const statsRouter = Router();
statsRouter.use(requireAuth, requireAdmin);

const DAY_MS = 24 * 60 * 60 * 1000;
// Orders that count as revenue.
const REVENUE_STATUSES: Prisma.OrderWhereInput = { status: { in: ['PAID', 'SHIPPED'] } };

/** Percent change from `before` to `now`; null when there is nothing to compare against. */
function change(now: number, before: number) {
  return before === 0 ? null : Math.round(((now - before) / before) * 100);
}

/** Everything the dashboard shows, in one request. */
statsRouter.get('/dashboard', async (_req, res) => {
  const now = new Date();
  const d30 = new Date(now.getTime() - 30 * DAY_MS);
  const d60 = new Date(now.getTime() - 60 * DAY_MS);
  const monthStart = new Date(now.getFullYear(), now.getMonth() - 11, 1);

  const [
    users,
    newUsers30,
    newUsersPrev30,
    activeProducts,
    outOfStock,
    revenue30,
    revenuePrev30,
    orders30,
    ordersPrev30,
    pendingOrders,
    monthly,
    topProducts,
    recentOrders,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { createdAt: { gte: d30 } } }),
    prisma.user.count({ where: { createdAt: { gte: d60, lt: d30 } } }),
    prisma.product.count({ where: { status: 'ACTIVE' } }),
    prisma.product.count({ where: { status: 'ACTIVE', stock: 0 } }),
    prisma.order.aggregate({ _sum: { total: true }, where: { ...REVENUE_STATUSES, createdAt: { gte: d30 } } }),
    prisma.order.aggregate({ _sum: { total: true }, where: { ...REVENUE_STATUSES, createdAt: { gte: d60, lt: d30 } } }),
    prisma.order.count({ where: { createdAt: { gte: d30 } } }),
    prisma.order.count({ where: { createdAt: { gte: d60, lt: d30 } } }),
    prisma.order.count({ where: { status: 'PENDING' } }),
    // Tagged template = parameterized query; no user input involved.
    prisma.$queryRaw<{ month: Date; revenue: Prisma.Decimal }[]>`
      SELECT date_trunc('month', "createdAt") AS month, SUM(total) AS revenue
      FROM "Order"
      WHERE status IN ('PAID', 'SHIPPED') AND "createdAt" >= ${monthStart}
      GROUP BY 1 ORDER BY 1`,
    prisma.$queryRaw<{ id: number; name: string; revenue: Prisma.Decimal }[]>`
      SELECT p.id, p.name, SUM(oi.quantity * oi."unitPrice") AS revenue
      FROM "OrderItem" oi
      JOIN "Order" o ON o.id = oi."orderId"
      JOIN "Product" p ON p.id = oi."productId"
      WHERE o.status IN ('PAID', 'SHIPPED')
      GROUP BY p.id, p.name
      ORDER BY revenue DESC
      LIMIT 4`,
    prisma.order.findMany({
      orderBy: { createdAt: 'desc' },
      take: 5,
      select: { id: true, number: true, status: true, total: true, createdAt: true, customer: { select: { name: true } } },
    }),
  ]);

  // Fill all 12 months, including ones without revenue.
  const months = Array.from({ length: 12 }, (_, i) => {
    const date = new Date(now.getFullYear(), now.getMonth() - 11 + i, 1);
    const row = monthly.find((m) => {
      const d = new Date(m.month);
      return d.getFullYear() === date.getFullYear() && d.getMonth() === date.getMonth();
    });
    // Format from local year/month: toISOString() would shift to UTC and could show the previous month.
    const month = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    return { month, revenue: row ? Number(row.revenue) : 0 };
  });

  const rev30 = Number(revenue30._sum.total ?? 0);
  const revPrev = Number(revenuePrev30._sum.total ?? 0);

  res.json({
    users: { total: users, new30: newUsers30, change: change(newUsers30, newUsersPrev30) },
    products: { active: activeProducts, outOfStock },
    revenue: { last30: rev30, change: change(rev30, revPrev) },
    orders: { last30: orders30, change: change(orders30, ordersPrev30), pending: pendingOrders },
    months,
    topProducts: topProducts.map((p) => ({ id: p.id, name: p.name, revenue: Number(p.revenue) })),
    recentOrders,
  });
});

/** Small endpoint for the sidebar badge on every page. */
statsRouter.get('/badges', async (_req, res) => {
  res.json({ pendingOrders: await prisma.order.count({ where: { status: 'PENDING' } }) });
});
