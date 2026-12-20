import { defineConfig, type PluginOption } from 'vite';
import react from '@vitejs/plugin-react';
import { visualizer } from 'rollup-plugin-visualizer';

const metaUrl = (import.meta as unknown as { url: string }).url;
const srcPath = decodeURIComponent(new URL('./src', metaUrl).pathname).replace(
  /^\/([A-Za-z]:)/,
  '$1'
);

const shouldAnalyze = process.env.ANALYZE === 'true';
const shouldProfile = process.env.PROFILE === 'true';
const outDir = process.env.OUT_DIR || 'dist';

const plugins: PluginOption[] = [react()];
if (shouldAnalyze) {
  plugins.push(
    visualizer({
      filename: `${outDir}/bundle-stats.html`,
      template: 'treemap',
      gzipSize: true,
      brotliSize: true,
      open: false,
    })
  );
}

export default defineConfig({
  plugins,
  build: {
    outDir,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (
            id.includes('/recharts/') ||
            id.includes('/d3-') ||
            id.includes('/lodash/') ||
            id.includes('/decimal.js-light/') ||
            id.includes('/react-smooth/') ||
            id.includes('/victory-vendor/') ||
            id.includes('\\recharts\\') ||
            id.includes('\\d3-') ||
            id.includes('\\lodash\\') ||
            id.includes('\\decimal.js-light\\') ||
            id.includes('\\react-smooth\\') ||
            id.includes('\\victory-vendor\\')
          ) {
            return 'recharts-vendor';
          }
          if (
            id.includes('@reduxjs/toolkit') ||
            id.includes('react-redux') ||
            id.includes('/redux/') ||
            id.includes('\\redux\\') ||
            id.includes('/immer/') ||
            id.includes('\\immer\\') ||
            id.includes('/reselect/') ||
            id.includes('\\reselect\\')
          ) {
            return 'redux-vendor';
          }
          if (id.includes('react-window')) {
            return 'virtual-vendor';
          }
          if (id.includes('lucide-react')) {
            return 'icons-vendor';
          }
          if (
            id.includes('/react/') ||
            id.includes('\\react\\') ||
            id.includes('/react-dom/') ||
            id.includes('\\react-dom\\') ||
            id.includes('/scheduler/') ||
            id.includes('\\scheduler\\')
          ) {
            return 'react-vendor';
          }
          return undefined;
        },
      },
    },
  },
  resolve: {
    alias: {
      '@': srcPath,
      ...(shouldProfile ? { 'react-dom/client': 'react-dom/profiling' } : {}),
    },
  },
});
