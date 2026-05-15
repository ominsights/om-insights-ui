import { spawnSync } from 'node:child_process';
import path from 'node:path';

function parseArgs(argv = process.argv.slice(2)) {
  const parsed = new Map();
  for (const arg of argv) {
    if (!arg.startsWith('--')) continue;
    const [key, value] = arg.slice(2).split('=');
    parsed.set(key, value ?? true);
  }

  return {
    mode: String(parsed.get('mode') ?? process.env.RESPONSIVE_MODE ?? 'deployed'),
    baseUrl: String(
      parsed.get('base-url') ??
        process.env.PLAYWRIGHT_BASE_URL ??
        process.env.DEPLOY_URL ??
        'http://127.0.0.1:4200'
    ),
  };
}

const cli = parseArgs();
const playwrightBin = path.resolve(process.cwd(), 'node_modules/.bin/playwright');
const configPath = path.resolve(process.cwd(), 'tests/responsive/playwright.responsive.config.ts');
const env = {
  ...process.env,
  RESPONSIVE_MODE: cli.mode,
  PLAYWRIGHT_BASE_URL: cli.baseUrl,
};

const result = spawnSync(
  playwrightBin,
  ['test', '-c', configPath, 'tests/responsive/deployed-smoke.spec.ts'],
  {
    cwd: process.cwd(),
    env,
    stdio: 'inherit',
    shell: process.platform === 'win32',
  }
);

process.exit(result.status ?? 1);
