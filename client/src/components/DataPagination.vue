<script setup lang="ts">
import type { PageInfo } from '@shared/api-types';
import { computed } from 'vue';

const props = defineProps<{ info: PageInfo }>();
defineEmits<{ page: [page: number] }>();

const from = computed(() => (props.info.total ? (props.info.page - 1) * props.info.pageSize + 1 : 0));
const to = computed(() => Math.min(props.info.page * props.info.pageSize, props.info.total));
const buttonClass =
  'rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50';
</script>

<template>
  <div class="flex items-center justify-between gap-3 border-t border-slate-100 px-5 py-3">
    <p class="text-sm text-slate-500">
      Showing <span class="font-medium text-slate-700">{{ from }}–{{ to }}</span> of
      <span class="font-medium text-slate-700">{{ info.total }}</span>
    </p>
    <div class="flex gap-2">
      <button type="button" :class="buttonClass" :disabled="info.page <= 1" @click="$emit('page', info.page - 1)">Previous</button>
      <button type="button" :class="buttonClass" :disabled="info.page >= info.pages" @click="$emit('page', info.page + 1)">Next</button>
    </div>
  </div>
</template>
