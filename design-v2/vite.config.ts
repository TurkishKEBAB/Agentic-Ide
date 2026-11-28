import { fileURLToPath } from 'node:url';

import { defineConfig } from 'vite';

import { patchedDomPurifyPlugin } from '../design-prototype/monaco-sanitizer';

export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  base: './',
  publicDir: false,
  plugins: [patchedDomPurifyPlugin()],
  server: { host: '127.0.0.1', port: 5174, strictPort: true },
  worker: { format: 'es' },
});
