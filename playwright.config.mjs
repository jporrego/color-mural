import { defineConfig } from '@playwright/test';

const baseURL = 'http://127.0.0.1:4328';

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.mjs',
  use: {
    baseURL,
    channel: process.env.PLAYWRIGHT_CHANNEL,
    reducedMotion: 'reduce',
  },
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port 4328',
    url: baseURL,
    reuseExistingServer: false,
  },
});
