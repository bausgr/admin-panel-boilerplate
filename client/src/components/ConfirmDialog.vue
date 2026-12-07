<script setup lang="ts">
import { computed } from 'vue';
import BaseDialog from './BaseDialog.vue';
import { confirmState } from '@/composables/useConfirm';
import { secondaryButtonClass } from '@/utils/styles';

const open = computed({
  get: () => confirmState.open,
  set: (value) => {
    // Closed by Escape or Cancel: answer "no" unless confirm() already answered.
    if (!value) answer(false);
  },
});

function answer(ok: boolean) {
  const resolve = confirmState.resolve;
  confirmState.resolve = null;
  confirmState.open = false;
  resolve?.(ok);
}
</script>

<template>
  <BaseDialog v-model:open="open" labelledby="confirmTitle" size="sm">
    <form class="p-6" @submit.prevent="answer(true)">
      <h2 id="confirmTitle" class="text-base font-semibold text-slate-900">{{ confirmState.title }}</h2>
      <p class="mt-2 text-sm text-slate-600">{{ confirmState.message }}</p>
      <div class="mt-6 flex justify-end gap-2">
        <button type="button" :class="secondaryButtonClass" @click="answer(false)">Cancel</button>
        <button type="submit" class="rounded-lg bg-rose-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-rose-700">
          {{ confirmState.confirmLabel }}
        </button>
      </div>
    </form>
  </BaseDialog>
</template>
