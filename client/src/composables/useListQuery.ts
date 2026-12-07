import type { Paged } from '@shared/api-types';
import { useDebounceFn } from '@vueuse/core';
import { reactive, ref, shallowRef, watch, type UnwrapNestedRefs } from 'vue';
import { api, errorMessage } from '@/api/client';

/**
 * A paged, filtered list from one of the API's list endpoints (?search=&page=&pageSize=&<filters>).
 * Search is debounced; filter changes reload from page 1. Exposes error state; the page shows it.
 */
export function useListQuery<T, F extends Record<string, string>>(endpoint: string, initialFilters: F, pageSize = 10) {
  const search = ref('');
  const filters = reactive({ ...initialFilters }) as UnwrapNestedRefs<F>;
  const page = ref(1);
  const data = shallowRef<Paged<T> | null>(null);
  const loading = ref(false);
  const error = ref<string | null>(null);
  let latest = 0;

  async function load(): Promise<void> {
    const request = ++latest;
    loading.value = true;
    error.value = null;
    const params = new URLSearchParams({ page: String(page.value), pageSize: String(pageSize) });
    if (search.value.trim()) params.set('search', search.value.trim());
    for (const [key, value] of Object.entries(filters)) if (value) params.set(key, String(value));
    try {
      const result = await api<Paged<T>>(`${endpoint}?${params}`);
      if (request === latest) data.value = result;
    } catch (err) {
      if (request === latest) error.value = errorMessage(err);
    } finally {
      if (request === latest) loading.value = false;
    }
  }

  function reload(): Promise<void> {
    page.value = 1;
    return load();
  }

  function setPage(n: number): Promise<void> {
    page.value = n;
    return load();
  }

  watch(search, useDebounceFn(reload, 300));
  watch(() => ({ ...filters }), reload, { deep: true });
  void load();

  return { search, filters, page, data, loading, error, load, reload, setPage };
}
