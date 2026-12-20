import { defineConfig } from 'vitest/config';

const metaUrl = (import.meta as unknown as { url: string }).url;
const srcPath = decodeURIComponent(new URL('./src', metaUrl).pathname).replace(
  /^\/([A-Za-z]:)/,
  '$1'
);

export default defineConfig({
  resolve: {
    alias: {
      '@': srcPath,
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/__tests__/setup.ts'],
  },
});
