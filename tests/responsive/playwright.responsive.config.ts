import { defineConfig } from '@playwright/test';
import { parseResponsiveArgs } from './args';

const args = parseResponsiveArgs();

export default defineConfig({
  testDir: '.',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  forbidOnly: !!process.env['CI'],
  retries: process.env['CI'] ? 1 : 0,
  reporter: [['list'], ['html', { outputFolder: 'playwright-report/responsive', open: 'never' }]],
  outputDir: 'test-results/responsive',
  use: {
    baseURL: args.baseUrl,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer:
    args.mode === 'mock'
      ? {
          command: 'npm start -- --host 127.0.0.1 --port 4200',
          url: args.baseUrl,
          reuseExistingServer: true,
          timeout: 120_000,
        }
      : undefined,
});
