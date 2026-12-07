import { fileURLToPath, URL } from 'node:url';
import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: [
      {
        extends: false,
        test: { name: 'server', environment: 'node', include: ['tests/**/*.test.ts'] },
      },
      {
        extends: false,
        plugins: [vue()],
        resolve: {
          alias: {
            '@': fileURLToPath(new URL('./client/src', import.meta.url)),
            '@shared': fileURLToPath(new URL('./src/shared', import.meta.url)),
          },
        },
        test: {
          name: 'client',
          environment: 'jsdom',
          include: ['client/src/**/*.test.ts'],
          setupFiles: ['client/src/test/setup.ts'],
        },
      },
    ],
  },
});
