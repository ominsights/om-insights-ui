import { defineConfig, devices } from '@playwright/test';
import { resolveConfig } from './config';

const config = resolveConfig();

export default defineConfig({
  expect: { timeout: 12_000 },
  forbidOnly: !!process.env['CI'],
  fullyParallel: false,
  globalSetup: './global-setup',
  globalTeardown: './global-teardown',
  outputDir: 'test-results',
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  retries: process.env['CI'] ? 1 : 0,
  testDir: '.',
  timeout: 90_000,
  workers: 1,
  use: {
    baseURL: config.uiBaseUrl,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'npm start -- --host 127.0.0.1 --port 4200',
    reuseExistingServer: true,
    timeout: 120_000,
    url: config.uiBaseUrl,
  },
  projects: [
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], viewport: { height: 900, width: 1280 } },
    },
  ],
});
