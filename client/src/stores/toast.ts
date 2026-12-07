import { defineStore } from 'pinia';
import { ref } from 'vue';

export type ToastKind = 'success' | 'error';

/**
 * One short message at a time, shown by ToastHost. Success messages fade after 3.5 s; errors stay
 * until dismissed (WCAG 2.2.1: no time limit on information the user needs).
 */
export const useToastStore = defineStore('toast', () => {
  const message = ref('');
  const kind = ref<ToastKind>('success');
  let timer: ReturnType<typeof setTimeout> | undefined;

  function show(text: string, type: ToastKind = 'success'): void {
    message.value = text;
    kind.value = type;
    clearTimeout(timer);
    if (type === 'success') timer = setTimeout(dismiss, 3500);
  }

  function dismiss(): void {
    clearTimeout(timer);
    message.value = '';
  }

  return { message, kind, show, dismiss };
});
