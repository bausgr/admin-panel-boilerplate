import { fieldErrorsOf, type FieldErrors } from '@shared/schemas';
import { nextTick, ref, type Ref } from 'vue';
import type { z } from 'zod';
import { ApiError, errorMessage } from '@/api/client';

/**
 * Error state for a dialog form: a summary message plus the first message per field, filled from the
 * shared Zod schema (before submit) or from the API's 400/409 answer. Focuses the first invalid input.
 */
export function useFormErrors(form: Ref<HTMLFormElement | null | undefined>) {
  const summary = ref('');
  const fields = ref<Record<string, string>>({});

  function reset() {
    summary.value = '';
    fields.value = {};
  }

  async function show(message: string, fieldErrors: FieldErrors = {}) {
    summary.value = message;
    fields.value = Object.fromEntries(
      Object.entries(fieldErrors).flatMap(([name, messages]) => (messages?.[0] ? [[name, messages[0]]] : [])),
    );
    await nextTick();
    form.value?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }

  /** Validates with the shared schema; shows the errors and returns false if invalid. */
  async function check(schema: z.ZodType, data: unknown): Promise<boolean> {
    const errors = fieldErrorsOf(schema, data);
    if (!errors) return true;
    await show('Please check the form.', errors);
    return false;
  }

  /** Shows an error thrown by api(). */
  function fromError(err: unknown) {
    return show(errorMessage(err), err instanceof ApiError ? err.fields : {});
  }

  return { summary, fields, reset, show, check, fromError };
}
