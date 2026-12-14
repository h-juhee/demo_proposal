import { defineConfig } from '@playwright/test';

const baseURL = 'http://127.0.0.1:4187';
export default defineConfig({
  testDir: './tests',
  use: { baseURL, channel: process.env.BROWSER_CHANNEL || undefined },
  webServer: {
    command: 'npm run build && npm run preview -- --host 127.0.0.1 --port 4187 --strictPort',
    url: baseURL
  }
});
