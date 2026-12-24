import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: '.',
  testMatch: 'transport-workflows.spec.ts',
  workers: 1,
  timeout: 60000,
  expect: { timeout: 15000 },
  reporter: 'list',
  use: { baseURL: 'http://127.0.0.1:4194', browserName: 'chromium', channel: process.env.TRANSPORT_E2E_BROWSER_CHANNEL || undefined, viewport: { width: 1440, height: 900 },
    screenshot: 'only-on-failure', trace: 'retain-on-failure' },
  webServer: { command: 'node --require ./src/test/patch-vite-windows-net-use.cjs ./node_modules/vite/bin/vite.js --config e2e/fixtures/transport-workflows/vite.config.mjs',
    cwd: '../..', url: 'http://127.0.0.1:4194', reuseExistingServer: true, timeout: 120000 },
});
