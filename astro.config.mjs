import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://www.colormural.cl',
  output: 'static',
  // Keep the existing Cloudflare Pages output directory.
  outDir: './out',
});
