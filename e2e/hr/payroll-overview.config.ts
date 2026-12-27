/* eslint-disable import/no-extraneous-dependencies */
import { defineConfig } from '@playwright/test';

const port = Number(process.env.PAYROLL_FIXTURE_PORT ?? 4596);
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: '.',
  testMatch: 'payroll-overview.spec.ts',
  workers: 1,
  timeout: 60000,
  expect: { timeout: 15000 },
  outputDir: '../../.artifacts/payroll-overview/browser',
  use: { baseURL, viewport: { width: 1440, height: 900 } },
  webServer: {
    command:
      `node --require ./src/test/patch-vite-windows-net-use.cjs node_modules/vite/bin/vite.js --configLoader runner --config e2e/fixtures/payroll-overview/vite.config.mts --port ${port}`,
    cwd: '../..',
    url: baseURL,
    // A running server can belong to another worktree and silently test different code.
    reuseExistingServer: false,
    timeout: 120000,
  },
});
