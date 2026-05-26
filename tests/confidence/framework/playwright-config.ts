import path from 'node:path';
import { defineConfig, devices, type PlaywrightTestConfig } from '@playwright/test';
import type { ConfidenceBaseConfig } from './types';

export interface ConfidencePlaywrightOptions {
  globalSetup: string;
  globalTeardown: string;
  projectName?: string;
  suiteDir: string;
  testDir?: string;
}

export function defineConfidenceSuiteConfig(
  config: ConfidenceBaseConfig,
  options: ConfidencePlaywrightOptions
): PlaywrightTestConfig {
  return defineConfig({
    expect: { timeout: 12_000 },
    forbidOnly: !!process.env['CI'],
    fullyParallel: false,
    globalSetup: options.globalSetup,
    globalTeardown: options.globalTeardown,
    outputDir: path.join(options.suiteDir, 'test-results'),
    reporter: [['list'], ['html', { open: 'never', outputFolder: path.join(options.suiteDir, 'playwright-report') }]],
    retries: process.env['CI'] ? 1 : 0,
    testDir: options.testDir || path.join(options.suiteDir, 'checkpoints'),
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
        name: options.projectName || 'desktop',
        use: { ...devices['Desktop Chrome'], viewport: { height: 900, width: 1280 } },
      },
    ],
  });
}
