import { defineConfig } from 'vite';
import { readFileSync } from 'node:fs';

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));

// base './' so the same build works on the web, inside Electron (file://) and inside Capacitor.
// __APP_VERSION__ / __BUILT_AT__ are shown in Settings, so Ahmed can see which copy he is on.
export default defineConfig({
  base: './',
  define: { __APP_VERSION__: JSON.stringify(version), __BUILT_AT__: JSON.stringify(new Date().toISOString()) },
  build: { outDir: 'dist', emptyOutDir: true }
});
