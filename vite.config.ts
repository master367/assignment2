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
  },
  resolve: {
    alias: {
      '@': srcPath,
      ...(shouldProfile ? { 'react-dom/client': 'react-dom/profiling' } : {}),
    },
  },
});
