import { defineConfig } from '@playwright/test';

const preview = process.env.CLOUDFLARE_PREVIEW_URL?.replace(/\/$/, '');
if (
  preview &&
  !/^https:\/\/[a-z0-9-]+\.color-mural\.pages\.dev$/.test(preview)
) {
  throw new Error('Expected the Color Mural Cloudflare Pages preview origin.');
}
const baseURL = preview || 'http://127.0.0.1:4328';

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.mjs',
  timeout: preview ? 120000 : 45000,
  expect: { timeout: preview ? 15000 : 5000 },
  use: {
    baseURL,
    channel: process.env.PLAYWRIGHT_CHANNEL,
    reducedMotion: 'reduce',
  },
  webServer: preview
    ? undefined
    : {
        command: 'npm run preview -- --host 127.0.0.1 --port 4328',
        url: baseURL,
        reuseExistingServer: false,
      },
});
