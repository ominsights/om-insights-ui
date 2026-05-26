import { defineConfidenceSuiteConfig } from '../../framework/playwright-config';
import { LEGAL_MATTER_SUITE_DIR, resolveConfig } from './support/suite-config';

const config = resolveConfig();

export default defineConfidenceSuiteConfig(config, {
  globalSetup: './support/global-setup',
  globalTeardown: './support/global-teardown',
  projectName: 'legal-matter-desktop',
  suiteDir: LEGAL_MATTER_SUITE_DIR,
});
