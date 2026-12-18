/* eslint-disable import/no-extraneous-dependencies */
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: '.',
  testMatch: 'staff-appraisals.live.ts',
  timeout: 300_000,
  expect: { timeout: 30_000 },
  use: {
    baseURL: process.env.E2E_BASE_URL,
    actionTimeout: 30_000,
    navigationTimeout: 90_000,
    ignoreHTTPSErrors: false,
    locale: 'en-IN',
    timezoneId: 'Asia/Kolkata',
    trace: 'off',
    video: 'off',
    screenshot: 'off',
  },
});
