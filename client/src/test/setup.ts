// Vitest setup for client tests (jsdom): MSW for the API, plus the browser APIs jsdom lacks.
import { cleanup } from '@testing-library/vue';
import { afterAll, afterEach, beforeAll } from 'vitest';
import { server } from './server';

// jsdom has <dialog> but not showModal()/close(): enough of them for BaseDialog.
if (!HTMLDialogElement.prototype.showModal) {
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement, returnValue?: string) {
    if (!this.open) return;
    this.open = false;
    if (returnValue !== undefined) this.returnValue = returnValue;
    this.dispatchEvent(new Event('close'));
  };
}

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
  // The app calls fetch('/api/...'); Node's fetch needs absolute URLs. Wrap after MSW patched fetch.
  const mswFetch = globalThis.fetch;
  globalThis.fetch = (input, init) =>
    mswFetch(typeof input === 'string' && input.startsWith('/') ? new URL(input, window.location.origin) : input, init);
});

afterEach(() => {
  cleanup();
  server.resetHandlers();
  document.cookie = 'csrf_token=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
});

afterAll(() => server.close());
