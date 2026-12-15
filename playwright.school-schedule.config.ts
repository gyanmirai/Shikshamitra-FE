import { defineConfig } from '@playwright/test';

const vite = 'node ./node_modules/vite/bin/vite.js';
const config = '--config e2e/fixtures/school-schedule/vite.config.ts';
const preview = `${vite} preview ${config} --host 127.0.0.1 --port 4184 --strictPort`;

export default defineConfig({
  testDir: './e2e/communication',
  testMatch: 'school-schedule.spec.ts',
  workers: 1,
  timeout: 150_000,
  expect: { timeout: 10_000 },
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:4184',
    browserName: 'chromium',
    actionTimeout: 15_000,
    launchOptions: process.env.E2E_BROWSER_EXECUTABLE_PATH
      ? { executablePath: process.env.E2E_BROWSER_EXECUTABLE_PATH }
      : undefined,
    timezoneId: 'Asia/Kolkata',
  },
  webServer: {
    command: process.env.SCHOOL_SCHEDULE_USE_BUILT === '1' ? preview : `${vite} build ${config} && ${preview}`,
    url: 'http://127.0.0.1:4184/e2e/fixtures/school-schedule/index.html',
    reuseExistingServer: false,
    timeout: 240_000,
  },
});
