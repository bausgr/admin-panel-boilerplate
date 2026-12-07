// JSON response shapes of the API, as the Vue client receives them (dates as ISO strings,
// Prisma Decimals as strings). Keep in step with the `select`s in src/*/routes.ts.
import type { OrderStatus, ProductStatus, UserRole, UserStatus } from './schemas.js';

export interface PageInfo {
  total: number;
  page: number;
  pageSize: number;
  pages: number;
}

export interface Paged<T> extends PageInfo {
  items: T[];
}

export interface ApiErrorBody {
  error?: string;
  fields?: Record<string, string[] | undefined>;
}

export interface SessionUser {
  id: number;
  name: string;
  email: string;
  role: UserRole;
}

export interface User {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  createdAt: string;
  _count: { orders: number };
}

export interface Product {
  id: number;
  name: string;
  sku: string;
  /** Decimal(10,2) as a string, e.g. "19.90". */
  price: string;
  stock: number;
  status: ProductStatus;
  createdAt: string;
  _count: { orderItems: number };
}

export interface OrderSummary {
  id: number;
  number: string;
  status: OrderStatus;
  /** Decimal as a string. */
  total: string;
  createdAt: string;
  customer: { id: number; name: string; email: string };
  _count: { items: number };
}

export interface OrderDetail extends OrderSummary {
  items: {
    id: number;
    quantity: number;
    unitPrice: string;
    product: { id: number; name: string; sku: string };
  }[];
}

export interface DashboardStats {
  users: { total: number; new30: number; change: number | null };
  products: { active: number; outOfStock: number };
  revenue: { last30: number; change: number | null };
  orders: { last30: number; change: number | null; pending: number };
  /** Last 12 months, oldest first; `month` is "YYYY-MM". */
  months: { month: string; revenue: number }[];
  topProducts: { id: number; name: string; revenue: number }[];
  recentOrders: RecentOrder[];
}

export interface RecentOrder {
  id: number;
  number: string;
  status: OrderStatus;
  total: string;
  createdAt: string;
  customer: { name: string };
}
