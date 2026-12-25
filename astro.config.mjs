import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://colormural.cl',
  output: 'static',
  // Both stylesheets together are ~5 kB compressed. Avoid blocking first paint.
  build: { inlineStylesheets: 'always' },
  // Keep the existing Cloudflare Pages output directory.
  outDir: './out',
});
