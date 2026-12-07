<script setup lang="ts">
import type { OrderDetail } from '@shared/api-types';
import type { OrderStatus } from '@shared/schemas';
import { computed, ref, watch } from 'vue';
import { api, errorMessage } from '@/api/client';
import BaseDialog from '@/components/BaseDialog.vue';
import { useConfirm } from '@/composables/useConfirm';
import { formatDate, formatMoney } from '@/utils/format';
import { primaryButtonClass } from '@/utils/styles';

const open = defineModel<boolean>('open', { required: true });
const props = defineProps<{ order: OrderDetail | null }>();
const emit = defineEmits<{ updated: [order: OrderDetail] }>();

const confirm = useConfirm();
const status = ref<OrderStatus>('PENDING');
const error = ref('');
const saving = ref(false);
// A cancelled order can't be reopened.
const cancelled = computed(() => props.order?.status === 'CANCELLED');

watch(open, (isOpen) => {
  if (!isOpen || !props.order) return;
  status.value = props.order.status;
  error.value = '';
});

async function save() {
  const order = props.order;
  if (!order) return;
  if (status.value === order.status) {
    open.value = false;
    return;
  }
  if (status.value === 'CANCELLED') {
    const ok = await confirm({
      title: 'Cancel order?',
      message: `Order ${order.number} will be cancelled and its items returned to stock. This can't be undone.`,
      confirmLabel: 'Cancel order',
    });
    if (!ok) return;
  }
  saving.value = true;
  try {
    const updated = await api<OrderDetail>(`/api/orders/${order.id}`, { method: 'PATCH', body: { status: status.value } });
    open.value = false;
    emit('updated', updated);
  } catch (err) {
    error.value = errorMessage(err);
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <BaseDialog v-model:open="open" labelledby="detailTitle" size="lg">
    <form v-if="order" class="p-6" @submit.prevent="save">
      <div class="flex items-start justify-between gap-4">
        <div>
          <h2 id="detailTitle" class="text-lg font-semibold text-slate-900">Order {{ order.number }}</h2>
          <p class="mt-0.5 text-sm text-slate-500">{{ order.customer.name }} · {{ formatDate(order.createdAt) }}</p>
        </div>
        <button type="button" class="rounded-md p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label="Close" @click="open = false">
          <i aria-hidden="true" class="fas fa-xmark"></i>
        </button>
      </div>
      <p v-if="error" class="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700" role="alert">{{ error }}</p>
      <table class="mt-4 w-full text-left text-sm">
        <caption class="sr-only">Order items</caption>
        <thead class="border-b border-slate-100 text-xs uppercase tracking-wide text-slate-500">
          <tr>
            <th scope="col" class="py-2 font-medium">Product</th>
            <th scope="col" class="py-2 text-right font-medium">Qty</th>
            <th scope="col" class="py-2 text-right font-medium">Price</th>
            <th scope="col" class="py-2 text-right font-medium">Subtotal</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-100">
          <tr v-for="item in order.items" :key="item.id">
            <td class="py-2">
              <p class="text-slate-800">{{ item.product.name }}</p>
              <p class="text-xs text-slate-500">{{ item.product.sku }}</p>
            </td>
            <td class="py-2 text-right tabular-nums">{{ item.quantity }}</td>
            <td class="py-2 text-right tabular-nums">{{ formatMoney(item.unitPrice) }}</td>
            <td class="py-2 text-right tabular-nums">{{ formatMoney(Number(item.unitPrice) * item.quantity) }}</td>
          </tr>
        </tbody>
        <tfoot>
          <tr class="border-t border-slate-200">
            <th scope="row" colspan="3" class="py-2 text-right font-semibold text-slate-900">Total</th>
            <td class="py-2 text-right font-semibold tabular-nums text-slate-900">{{ formatMoney(order.total) }}</td>
          </tr>
        </tfoot>
      </table>
      <div class="mt-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <label for="d-status" class="block text-sm font-medium text-slate-700">Status</label>
          <select
            id="d-status"
            v-model="status"
            :disabled="cancelled"
            aria-describedby="statusHelp"
            class="mt-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-brand-500 focus:outline-hidden focus:ring-2 focus:ring-brand-100"
          >
            <option value="PENDING">Pending</option>
            <option value="PAID">Paid</option>
            <option value="SHIPPED">Shipped</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
          <p id="statusHelp" class="mt-1 text-xs text-slate-500">
            {{ cancelled ? 'Cancelled orders cannot be reopened.' : 'Cancelling returns the items to stock.' }}
          </p>
        </div>
        <button type="submit" :class="primaryButtonClass" :disabled="cancelled || saving">Save status</button>
      </div>
    </form>
  </BaseDialog>
</template>
