<script setup lang="ts">
import type { Product } from '@shared/api-types';
import type { ProductStatus } from '@shared/schemas';
import { ref } from 'vue';
import { api, errorMessage } from '@/api/client';
import DataPagination from '@/components/DataPagination.vue';
import StatusBadge, { type BadgeColor } from '@/components/StatusBadge.vue';
import { useConfirm } from '@/composables/useConfirm';
import { useListQuery } from '@/composables/useListQuery';
import { useToastStore } from '@/stores/toast';
import { formatMoney, titleCase } from '@/utils/format';
import { filterInputClass } from '@/utils/styles';
import ProductFormDialog from './ProductFormDialog.vue';

const STATUS_COLORS: Record<ProductStatus, BadgeColor> = { ACTIVE: 'green', DRAFT: 'amber', ARCHIVED: 'slate' };

const toast = useToastStore();
const confirm = useConfirm();
const list = useListQuery<Product, { status: '' | ProductStatus }>('/api/products', { status: '' });
const { search, filters, data, loading, error } = list;

const dialogOpen = ref(false);
const editing = ref<Product | null>(null);

function openDialog(product: Product | null) {
  editing.value = product;
  dialogOpen.value = true;
}

function onSaved(_product: Product, created: boolean) {
  toast.show(created ? 'Product added.' : 'Product updated.');
  void (created ? list.reload() : list.load());
}

async function remove(product: Product) {
  const ok = await confirm({ title: 'Delete product?', message: `${product.name} will be permanently deleted.` });
  if (!ok) return;
  try {
    await api(`/api/products/${product.id}`, { method: 'DELETE' });
    toast.show('Product deleted.');
    void list.load();
  } catch (err) {
    toast.show(errorMessage(err), 'error');
  }
}
</script>

<template>
  <div class="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
    <div>
      <h1 class="text-2xl font-semibold tracking-tight text-slate-900">Products</h1>
      <p class="mt-1 text-sm text-slate-500">Catalog, prices and stock.</p>
    </div>
    <button
      type="button"
      class="inline-flex items-center gap-2 self-start rounded-lg bg-brand-600 px-3.5 py-2 text-sm font-medium text-white shadow-xs hover:bg-brand-700 sm:self-auto"
      @click="openDialog(null)"
    >
      <i aria-hidden="true" class="fas fa-plus"></i>Add product
    </button>
  </div>

  <section class="rounded-xl border border-slate-200 bg-white">
    <form class="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row" role="search" @submit.prevent>
      <div class="relative flex-1">
        <label for="search" class="sr-only">Search by name or SKU</label>
        <i aria-hidden="true" class="fas fa-magnifying-glass pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400"></i>
        <input
          id="search"
          v-model="search"
          type="search"
          placeholder="Search by name or SKU"
          class="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm placeholder:text-slate-400 focus:border-brand-500 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-brand-100"
        />
      </div>
      <div>
        <label for="statusFilter" class="sr-only">Status</label>
        <select id="statusFilter" v-model="filters.status" :class="filterInputClass">
          <option value="">All statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="DRAFT">Draft</option>
          <option value="ARCHIVED">Archived</option>
        </select>
      </div>
    </form>

    <div class="relative overflow-x-auto">
      <table class="w-full text-left text-sm">
        <caption class="sr-only">Products</caption>
        <thead class="border-b border-slate-100 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
          <tr>
            <th scope="col" class="px-5 py-3 font-medium">Product</th>
            <th scope="col" class="px-5 py-3 text-right font-medium">Price</th>
            <th scope="col" class="px-5 py-3 text-right font-medium">Stock</th>
            <th scope="col" class="px-5 py-3 font-medium">Status</th>
            <th scope="col" class="hidden px-5 py-3 text-right font-medium md:table-cell">Times ordered</th>
            <th scope="col" class="px-5 py-3 text-right font-medium"><span class="sr-only">Actions</span></th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-100" aria-live="polite">
          <tr v-if="error">
            <td colspan="6" class="px-5 py-8 text-center text-rose-700">{{ error }}</td>
          </tr>
          <tr v-else-if="loading && !data">
            <td colspan="6" class="px-5 py-8 text-center text-slate-500">Loading…</td>
          </tr>
          <tr v-else-if="data && !data.items.length">
            <td colspan="6" class="px-5 py-8 text-center text-slate-500">No products match these filters.</td>
          </tr>
          <template v-else-if="data">
            <tr v-for="p in data.items" :key="p.id" class="hover:bg-slate-50">
              <td class="px-5 py-3">
                <p class="font-medium text-slate-900">{{ p.name }}</p>
                <p class="text-xs text-slate-500">{{ p.sku }}</p>
              </td>
              <td class="whitespace-nowrap px-5 py-3 text-right tabular-nums text-slate-900">{{ formatMoney(p.price) }}</td>
              <td class="whitespace-nowrap px-5 py-3 text-right tabular-nums text-slate-600">
                <span v-if="p.stock === 0" class="font-medium text-rose-700">Out of stock</span>
                <span v-else-if="p.stock < 20" class="font-medium text-amber-800">{{ p.stock }} <span class="sr-only">(low)</span></span>
                <template v-else>{{ p.stock }}</template>
              </td>
              <td class="px-5 py-3"><StatusBadge :label="titleCase(p.status)" :color="STATUS_COLORS[p.status]" /></td>
              <td class="hidden px-5 py-3 text-right tabular-nums text-slate-600 md:table-cell">{{ p._count.orderItems }}</td>
              <td class="whitespace-nowrap px-5 py-3 text-right">
                <button type="button" class="rounded-md p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800" :aria-label="`Edit ${p.name}`" @click="openDialog(p)">
                  <i aria-hidden="true" class="fas fa-pen"></i>
                </button>
                <button type="button" class="rounded-md p-2 text-slate-500 hover:bg-rose-50 hover:text-rose-700" :aria-label="`Delete ${p.name}`" @click="remove(p)">
                  <i aria-hidden="true" class="fas fa-trash"></i>
                </button>
              </td>
            </tr>
          </template>
        </tbody>
      </table>
    </div>
    <DataPagination v-if="data" :info="data" @page="list.setPage" />
  </section>

  <ProductFormDialog v-model:open="dialogOpen" :product="editing" @saved="onSaved" />
</template>
