/* eslint-disable import/no-extraneous-dependencies -- Playwright is a test dependency. */
import path from 'node:path';
import { defineConfig } from '@playwright/test';

const repo = path.resolve(__dirname, '../..');
const baseURL = 'http://127.0.0.1:4192';

export default defineConfig({
  testDir: '.',
  testMatch: 'payment-term-version.fixture.ts',
  timeout: 120000,
  outputDir: path.join(repo, '.artifacts/payment-term-version/results'),
  use: { baseURL, channel: 'msedge' },
  webServer: {
    command: 'node --require ./src/test/patch-vite-windows-net-use.cjs node_modules/vite/bin/vite.js --config e2e/fixtures/payment-term-impact/vite.config.mts --port 4192',
    cwd: repo,
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 60000,
  },
});
