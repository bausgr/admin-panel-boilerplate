<script setup lang="ts">
import type { Product } from '@shared/api-types';
import { productCreateSchema, productUpdateSchema, type ProductStatus } from '@shared/schemas';
import { computed, reactive, ref, useTemplateRef, watch } from 'vue';
import { api } from '@/api/client';
import BaseDialog from '@/components/BaseDialog.vue';
import FormField from '@/components/FormField.vue';
import { useFormErrors } from '@/composables/useFormErrors';
import { inputClass, primaryButtonClass, secondaryButtonClass } from '@/utils/styles';

const open = defineModel<boolean>('open', { required: true });
/** null: add a new product. */
const props = defineProps<{ product: Product | null }>();
const emit = defineEmits<{ saved: [product: Product, created: boolean] }>();

// Number inputs give numbers, or '' when empty; the shared schema treats '' as missing.
type ProductForm = { name: string; sku: string; price: string | number; stock: string | number; status: ProductStatus };
const form = reactive<ProductForm>({ name: '', sku: '', price: '', stock: 0, status: 'ACTIVE' });
/** The values the dialog opened with, to send only what the user changed. */
let initial: ProductForm = { ...form };
const saving = ref(false);
const formEl = useTemplateRef('formEl');
const errors = useFormErrors(formEl);
const editing = computed(() => props.product !== null);

watch(open, (isOpen) => {
  if (!isOpen) return;
  const p = props.product;
  Object.assign(form, {
    name: p?.name ?? '',
    sku: p?.sku ?? '',
    price: p ? Number(p.price).toFixed(2) : '',
    stock: p?.stock ?? 0,
    status: p?.status ?? 'ACTIVE',
  });
  initial = { ...form };
  errors.reset();
});

/**
 * Edits send only the changed fields, so saving doesn't overwrite stock that orders changed
 * while the dialog was open (or any other field the user didn't touch).
 */
function changedFields(): Partial<ProductForm> {
  return Object.fromEntries(
    (Object.keys(form) as (keyof ProductForm)[])
      .filter((key) => String(form[key]) !== String(initial[key]))
      .map((key) => [key, form[key]]),
  );
}

async function save() {
  // Validate everything that is shown, whether or not it changed.
  if (!(await errors.check(editing.value ? productUpdateSchema : productCreateSchema, { ...form }))) return;
  const body = props.product ? changedFields() : { ...form };
  if (props.product && Object.keys(body).length === 0) {
    open.value = false;
    return;
  }
  saving.value = true;
  try {
    const saved = props.product
      ? await api<Product>(`/api/products/${props.product.id}`, { method: 'PATCH', body })
      : await api<Product>('/api/products', { method: 'POST', body });
    open.value = false;
    emit('saved', saved, !props.product);
  } catch (err) {
    await errors.fromError(err);
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <BaseDialog v-model:open="open" labelledby="productDialogTitle">
    <form ref="formEl" class="p-6" novalidate @submit.prevent="save">
      <h2 id="productDialogTitle" class="text-lg font-semibold text-slate-900">{{ editing ? 'Edit product' : 'Add product' }}</h2>
      <p v-if="errors.summary.value" class="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700" role="alert">{{ errors.summary.value }}</p>
      <div class="mt-4 space-y-4">
        <FormField id="f-name" v-model="form.name" label="Name" :error="errors.fields.value.name" required maxlength="120" autocomplete="off" autofocus />
        <FormField
          id="f-sku"
          v-model="form.sku"
          label="SKU"
          :error="errors.fields.value.sku"
          required
          maxlength="32"
          autocomplete="off"
          placeholder="SKU-1234"
          class="[&_input]:uppercase [&_input]:placeholder:normal-case [&_input]:placeholder:text-slate-400"
        />
        <div class="grid grid-cols-2 gap-3">
          <FormField id="f-price" v-model="form.price" label="Price (USD)" :error="errors.fields.value.price" type="number" required min="0" step="0.01" inputmode="decimal" />
          <FormField id="f-stock" v-model="form.stock" label="Stock" :error="errors.fields.value.stock" type="number" required min="0" step="1" inputmode="numeric" />
        </div>
        <div>
          <label for="f-status" class="block text-sm font-medium text-slate-700">Status</label>
          <select id="f-status" v-model="form.status" :class="inputClass">
            <option value="ACTIVE">Active</option>
            <option value="DRAFT">Draft</option>
            <option value="ARCHIVED">Archived</option>
          </select>
        </div>
      </div>
      <div class="mt-6 flex justify-end gap-2">
        <button type="button" :class="secondaryButtonClass" @click="open = false">Cancel</button>
        <button type="submit" :class="primaryButtonClass" :disabled="saving">Save</button>
      </div>
    </form>
  </BaseDialog>
</template>
