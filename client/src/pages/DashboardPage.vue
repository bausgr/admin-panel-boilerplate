<script setup lang="ts">
import type { DashboardStats } from '@shared/api-types';
import type { OrderStatus } from '@shared/schemas';
import { computed, onMounted, ref, shallowRef } from 'vue';
import { api, errorMessage } from '@/api/client';
import StatusBadge, { type BadgeColor } from '@/components/StatusBadge.vue';
import { useSessionStore } from '@/stores/session';
import { formatCompactMoney, formatDate, formatMoney, formatNumber, titleCase } from '@/utils/format';

const STATUS_COLORS: Record<OrderStatus, BadgeColor> = { PENDING: 'amber', PAID: 'green', SHIPPED: 'brand', CANCELLED: 'slate' };
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const session = useSessionStore();
const stats = shallowRef<DashboardStats | null>(null);
const loadError = ref<string | null>(null);

const monthName = (month: string) => MONTHS[Number(month.slice(5)) - 1] ?? month;

const bars = computed(() => {
  const months = stats.value?.months ?? [];
  const max = Math.max(1, ...months.map((m) => m.revenue));
  return months.map((m, i) => ({
    ...m,
    label: monthName(m.month),
    height: `${Math.max(1, (m.revenue / max) * 80)}%`,
    current: i === months.length - 1,
  }));
});

const chartLabel = computed(
  () =>
    'Monthly revenue in USD: ' +
    (stats.value?.months ?? []).map((m) => `${monthName(m.month)} ${m.month.slice(0, 4)} ${formatMoney(m.revenue)}`).join(', '),
);

const topProducts = computed(() => {
  const items = stats.value?.topProducts ?? [];
  const best = Math.max(1, ...items.map((p) => p.revenue));
  return items.map((p) => ({ ...p, width: `${(p.revenue / best) * 100}%` }));
});

/** What the small line under a KPI says. */
type KpiNote =
  | { kind: 'text'; text: string }
  | { kind: 'outOfStock'; count: number }
  | { kind: 'change'; pct: number };

const changeNote = (pct: number | null, fallback: string): KpiNote =>
  pct === null ? { kind: 'text', text: fallback } : { kind: 'change', pct };

const kpis = computed(() => {
  const s = stats.value;
  return [
    {
      title: 'Total users',
      icon: 'fa-users',
      tint: 'bg-indigo-50 text-indigo-600',
      value: s ? formatNumber(s.users.total) : '–',
      note: s ? ({ kind: 'text', text: `${formatNumber(s.users.new30)} new in the last 30 days` } as KpiNote) : null,
    },
    {
      title: 'Active products',
      icon: 'fa-box',
      tint: 'bg-sky-50 text-sky-600',
      value: s ? formatNumber(s.products.active) : '–',
      note: s
        ? ((s.products.outOfStock
            ? { kind: 'outOfStock', count: s.products.outOfStock }
            : { kind: 'text', text: 'All in stock' }) as KpiNote)
        : null,
    },
    {
      title: 'Revenue (30 days)',
      icon: 'fa-dollar-sign',
      tint: 'bg-amber-50 text-amber-600',
      value: s ? formatMoney(s.revenue.last30) : '–',
      note: s ? changeNote(s.revenue.change, 'No revenue in the previous 30 days') : null,
    },
    {
      title: 'Orders (30 days)',
      icon: 'fa-cart-shopping',
      tint: 'bg-emerald-50 text-emerald-600',
      value: s ? formatNumber(s.orders.last30) : '–',
      note: s ? changeNote(s.orders.change, 'No orders in the previous 30 days') : null,
    },
  ];
});

onMounted(async () => {
  try {
    stats.value = await api<DashboardStats>('/api/stats/dashboard');
  } catch (err) {
    loadError.value = errorMessage(err);
  }
});
</script>

<template>
  <div class="mb-6 flex flex-col gap-4 sm:mb-8 sm:flex-row sm:items-end sm:justify-between">
    <div>
      <h1 class="text-2xl font-semibold tracking-tight text-slate-900">Welcome back, {{ session.firstName }}</h1>
      <p class="mt-1 text-sm text-slate-500">Here's what's happening with your platform. Figures cover the last 30 days unless noted.</p>
    </div>
    <RouterLink
      :to="{ name: 'orders', query: { status: 'PENDING' } }"
      class="inline-flex shrink-0 items-center gap-2 self-start whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 sm:self-auto"
    >
      <i aria-hidden="true" class="fas fa-clock text-slate-400"></i>Pending orders:
      <span class="tabular-nums">{{ stats ? stats.orders.pending : '–' }}</span>
    </RouterLink>
  </div>

  <p v-if="loadError" class="mb-6 rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-700" role="alert">{{ loadError }}</p>

  <!-- KPI cards -->
  <h2 class="sr-only">Key metrics</h2>
  <section class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Key metrics">
    <article v-for="kpi in kpis" :key="kpi.title" class="rounded-xl border border-slate-200 bg-white p-5">
      <div class="flex items-center justify-between">
        <h3 class="text-sm font-medium text-slate-500">{{ kpi.title }}</h3>
        <span :class="['flex h-9 w-9 items-center justify-center rounded-lg', kpi.tint]"><i aria-hidden="true" :class="['fas', kpi.icon]"></i></span>
      </div>
      <p class="mt-3 text-3xl font-semibold tabular-nums tracking-tight text-slate-900">{{ kpi.value }}</p>
      <p class="mt-1 min-h-4 text-xs text-slate-500">
        <template v-if="kpi.note?.kind === 'text'">{{ kpi.note.text }}</template>
        <RouterLink v-else-if="kpi.note?.kind === 'outOfStock'" :to="{ name: 'products' }" class="font-medium text-rose-700 hover:underline">
          {{ kpi.note.count }} out of stock
        </RouterLink>
        <template v-else-if="kpi.note?.kind === 'change'">
          <span :class="['font-medium', kpi.note.pct >= 0 ? 'text-emerald-700' : 'text-rose-700']">
            <i aria-hidden="true" :class="['fas text-[10px]', kpi.note.pct >= 0 ? 'fa-arrow-up' : 'fa-arrow-down']"></i>
            <span class="sr-only">{{ kpi.note.pct >= 0 ? 'Up' : 'Down' }}</span>
            {{ Math.abs(kpi.note.pct) }}%
          </span>
          vs previous 30 days
        </template>
      </p>
    </article>
  </section>

  <!-- Chart + top products -->
  <section class="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
    <div class="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-2">
      <div class="flex items-baseline justify-between">
        <h2 class="text-base font-semibold text-slate-900">Revenue</h2>
        <span class="text-xs text-slate-500">Last 12 months, paid and shipped orders, USD</span>
      </div>
      <div class="mt-5 flex h-56 items-end gap-1.5 sm:gap-3" role="img" :aria-label="chartLabel">
        <div v-for="bar in bars" :key="bar.month" class="group flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2">
          <span class="whitespace-nowrap text-[10px] tabular-nums text-slate-600 opacity-0 transition group-hover:opacity-100">
            {{ formatCompactMoney(bar.revenue) }}
          </span>
          <!-- Height set through the CSSOM (allowed by the CSP), not a style attribute. -->
          <div
            :class="['w-full rounded-t-md transition-colors', bar.current ? 'bg-brand-600' : 'bg-brand-100 group-hover:bg-brand-500']"
            :style="{ height: bar.height }"
          ></div>
          <span class="text-[11px] text-slate-500">{{ bar.label.charAt(0) }}</span>
        </div>
      </div>
      <p class="mt-3 text-xs text-slate-500">Current month highlighted. Hover a bar to see its value.</p>
    </div>

    <div class="rounded-xl border border-slate-200 bg-white p-5">
      <h2 class="text-base font-semibold text-slate-900">Top products</h2>
      <p class="text-xs text-slate-500">By revenue, all time</p>
      <ul class="mt-4 space-y-4 text-sm">
        <li v-for="p in topProducts" :key="p.id">
          <div class="flex justify-between gap-3">
            <span class="font-medium text-slate-700">{{ p.name }}</span>
            <span class="tabular-nums text-slate-500">{{ formatCompactMoney(p.revenue) }}</span>
          </div>
          <div class="mt-1.5 h-1.5 rounded-full bg-slate-100"><div class="h-1.5 rounded-full bg-brand-500" :style="{ width: p.width }"></div></div>
        </li>
        <li v-if="stats && !topProducts.length" class="text-slate-500">No sales yet.</li>
      </ul>
    </div>
  </section>

  <!-- Recent orders -->
  <section class="mt-6 rounded-xl border border-slate-200 bg-white">
    <div class="flex items-center justify-between px-5 py-4">
      <h2 class="text-base font-semibold text-slate-900">Recent orders</h2>
      <RouterLink :to="{ name: 'orders' }" class="text-sm font-medium text-brand-600 hover:text-brand-700">View all<span class="sr-only"> orders</span></RouterLink>
    </div>
    <div class="relative overflow-x-auto">
      <table class="w-full text-left text-sm">
        <thead class="border-y border-slate-100 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
          <tr>
            <th scope="col" class="px-5 py-3 font-medium">Order</th>
            <th scope="col" class="px-5 py-3 font-medium">Customer</th>
            <th scope="col" class="hidden px-5 py-3 font-medium md:table-cell">Date</th>
            <th scope="col" class="px-5 py-3 font-medium">Status</th>
            <th scope="col" class="px-5 py-3 text-right font-medium">Total</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-100">
          <tr v-for="o in stats?.recentOrders ?? []" :key="o.id" class="hover:bg-slate-50">
            <td class="whitespace-nowrap px-5 py-3 font-medium text-slate-900">{{ o.number }}</td>
            <td class="whitespace-nowrap px-5 py-3 text-slate-600">{{ o.customer.name }}</td>
            <td class="hidden whitespace-nowrap px-5 py-3 text-slate-500 md:table-cell">{{ formatDate(o.createdAt) }}</td>
            <td class="px-5 py-3"><StatusBadge :label="titleCase(o.status)" :color="STATUS_COLORS[o.status]" /></td>
            <td class="whitespace-nowrap px-5 py-3 text-right tabular-nums text-slate-900">{{ formatMoney(o.total) }}</td>
          </tr>
          <tr v-if="stats && !stats.recentOrders.length">
            <td colspan="5" class="px-5 py-8 text-center text-slate-500">No orders yet.</td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>
