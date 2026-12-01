import { defineConfig } from 'astro/config';
import { fileURLToPath } from 'node:url';
import remarkProduct from './src/lib/remark-product.mjs';

// Static output. The library is linked from the repository root ("cursor-library": "file:..").
export default defineConfig({
  output: 'static',
  trailingSlash: 'always',
  build: { format: 'directory' },
  markdown: {
    remarkPlugins: [remarkProduct],
    shikiConfig: { themes: { light: 'github-light', dark: 'github-dark' }, defaultColor: false },
  },
  vite: {
    server: { fs: { allow: [fileURLToPath(new URL('..', import.meta.url))] } },
  },
});
