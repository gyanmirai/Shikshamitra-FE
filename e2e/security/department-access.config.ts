/* eslint-disable import/no-extraneous-dependencies -- Playwright configuration is test-only. */
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: '.',
  testMatch: 'department-access.spec.ts',
  workers: 1,
  timeout: 60000,
  expect: { timeout: 8000 },
  outputDir: '../../.artifacts/department-access/playwright',
  use: { baseURL: 'http://127.0.0.1:4329', screenshot: 'only-on-failure' },
  projects: [
    { name: 'desktop', use: { browserName: 'chromium', viewport: { width: 1440, height: 900 } } },
    { name: 'tablet', use: { browserName: 'chromium', viewport: { width: 768, height: 1024 } } },
    { name: 'mobile', use: { browserName: 'chromium', viewport: { width: 390, height: 844 } } },
  ],
  webServer: {
    command:
      'node node_modules/vite/bin/vite.js --config e2e/fixtures/department-access/vite.config.mts',
    cwd: '../..',
    url: 'http://127.0.0.1:4329',
    reuseExistingServer: false,
  },
});
