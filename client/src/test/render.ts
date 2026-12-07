import { render } from '@testing-library/vue';
import { createPinia, setActivePinia } from 'pinia';
import { defineComponent, h } from 'vue';
import { createMemoryHistory } from 'vue-router';
import App from '@/App.vue';
import { createAppRouter } from '@/router';

/** Renders the whole app (router, Pinia, dialogs, toasts) at `path`, as a user would open it. */
export async function renderApp(path: string) {
  const pinia = createPinia();
  setActivePinia(pinia);
  const router = createAppRouter(createMemoryHistory());
  await router.push(path);
  await router.isReady();
  const utils = render(defineComponent({ render: () => h(App) }), { global: { plugins: [pinia, router] } });
  return { ...utils, router, pinia };
}
