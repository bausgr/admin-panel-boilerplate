<script setup lang="ts">
import { useToastStore } from '@/stores/toast';

const toast = useToastStore();
</script>

<template>
  <!-- Both live regions stay in the DOM so screen readers announce new messages; errors are assertive. -->
  <div role="status" aria-live="polite">
    <p
      v-if="toast.message && toast.kind === 'success'"
      class="fixed bottom-4 right-4 z-[70] rounded-lg bg-slate-900 px-4 py-3 text-sm text-white shadow-lg"
    >
      {{ toast.message }}
    </p>
  </div>
  <div role="alert">
    <div
      v-if="toast.message && toast.kind === 'error'"
      class="fixed bottom-4 right-4 z-[70] flex max-w-sm items-start gap-3 rounded-lg bg-rose-600 py-3 pl-4 pr-2 text-sm text-white shadow-lg"
    >
      <p class="flex-1">{{ toast.message }}</p>
      <button
        type="button"
        class="-my-1 rounded-md p-1.5 text-rose-100 hover:bg-white/10 hover:text-white focus:outline-hidden focus:ring-2 focus:ring-white"
        aria-label="Dismiss message"
        @click="toast.dismiss()"
      >
        <i aria-hidden="true" class="fas fa-xmark"></i>
      </button>
    </div>
  </div>
</template>
