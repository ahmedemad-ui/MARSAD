import { defineConfig } from 'vite';

// base './' so the same build works on the web, inside Electron (file://) and inside Capacitor.
export default defineConfig({
  base: './',
  build: { outDir: 'dist', emptyOutDir: true }
});
