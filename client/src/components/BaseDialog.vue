<script setup lang="ts">
import { ref, watch, onMounted } from 'vue';

// Native <dialog> as a modal: focus trap, Escape and backdrop come from the browser.
const open = defineModel<boolean>('open', { required: true });
withDefaults(defineProps<{ labelledby: string; size?: 'sm' | 'md' | 'lg' }>(), { size: 'md' });

const dialog = ref<HTMLDialogElement>();
const SIZES = { sm: 'max-w-sm', md: 'max-w-md', lg: 'max-w-lg' } as const;

function sync(value: boolean) {
  const el = dialog.value;
  if (!el) return;
  if (value && !el.open) el.showModal();
  if (!value && el.open) el.close();
}

watch(open, sync);
onMounted(() => sync(open.value));
</script>

<template>
  <dialog
    ref="dialog"
    :class="['w-full rounded-xl p-0 shadow-xl backdrop:bg-slate-900/50', SIZES[size]]"
    :aria-labelledby="labelledby"
    @close="open = false"
  >
    <slot />
  </dialog>
</template>
