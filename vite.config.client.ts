import { defineConfig } from 'vite';

// Client build: the Zuzeee game SPA served inside the Reddit post webview.
export default defineConfig({
  root: 'src/client',
  base: './',
  build: {
    outDir: '../../dist/client',
    emptyOutDir: true,
    sourcemap: true,
    target: 'es2020',
    chunkSizeWarningLimit: 1200,
  },
});
