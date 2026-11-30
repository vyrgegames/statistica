import { defineConfig } from 'vite';

// Relative base so the build works at any path (e.g. username.github.io/statistica/).
export default defineConfig({
  base: './',
  build: { target: 'es2022', assetsInlineLimit: 0 },
  worker: { format: 'es' },
});
