import { reactive } from 'vue';

export interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel?: string;
}

/** Shared state for the single ConfirmDialog mounted in App.vue. */
export const confirmState = reactive({
  open: false,
  title: '',
  message: '',
  confirmLabel: 'Delete',
  resolve: null as ((ok: boolean) => void) | null,
});

/** Asks with an accessible modal dialog; resolves true if the user confirms. */
export function useConfirm() {
  return function confirm({ title, message, confirmLabel = 'Delete' }: ConfirmOptions): Promise<boolean> {
    confirmState.resolve?.(false);
    return new Promise((resolve) => {
      Object.assign(confirmState, { open: true, title, message, confirmLabel, resolve });
    });
  };
}
