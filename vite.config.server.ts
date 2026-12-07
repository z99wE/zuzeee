import { defineConfig } from 'vite';
import { builtinModules } from 'node:module';

// Server build: Express app bundled to CommonJS for the Devvit Web runtime.
export default defineConfig({
  ssr: {
    noExternal: true,
  },
  build: {
    ssr: 'src/server/index.ts',
    outDir: 'dist/server',
    emptyOutDir: true,
    target: 'node22',
    sourcemap: true,
    rollupOptions: {
      external: [...builtinModules, 'express', '@devvit/web'],
      output: {
        format: 'cjs',
        entryFileNames: 'index.cjs',
        inlineDynamicImports: true,
      },
    },
  },
});
