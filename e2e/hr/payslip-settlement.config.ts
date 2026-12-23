/* eslint-disable import/no-extraneous-dependencies */
import { defineConfig } from '@playwright/test';

const baseURL = process.env.E2E_BASE_URL;
if (!baseURL || !/^http:\/\/localhost:\d+$/.test(baseURL)) {
  throw new Error('Use an isolated localhost app with the disposable payroll fixture.');
}

export default defineConfig({
  testDir: '.',
  testMatch: 'payslip-settlement.live.ts',
  outputDir: '../../.artifacts/payroll-results',
  workers: 1,
  retries: 0,
  timeout: 600_000,
  expect: { timeout: 60_000 },
  use: {
    baseURL,
    actionTimeout: 45_000,
    navigationTimeout: 180_000,
    ignoreHTTPSErrors: false,
    locale: 'en-IN',
    timezoneId: 'Asia/Kolkata',
    trace: 'off',
    screenshot: 'off',
    video: 'off',
  },
});
