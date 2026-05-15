import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { parseResponsiveArgs } from '../args';

function run(command: string, args: string[], env: NodeJS.ProcessEnv): void {
  const result = spawnSync(command, args, {
    cwd: process.cwd(),
    env,
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });

  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

const cli = parseResponsiveArgs();
const command = cli.command ?? 'screenshots';
const playwrightBin = path.resolve(process.cwd(), 'node_modules/.bin/playwright');
const configPath = path.resolve(process.cwd(), 'tests/responsive/playwright.responsive.config.ts');
const env = {
  ...process.env,
  RESPONSIVE_MODE: cli.mode,
  SCREENSHOT_SET: cli.set,
  PLAYWRIGHT_BASE_URL: cli.baseUrl,
  RESPONSIVE_MOCK_WARN_UNMATCHED: cli.warnUnmatched ? '1' : '0',
};

if (command === 'screenshots') {
  run('tsx', ['tests/responsive/setup-auth-state.ts', `--mode=${cli.mode}`, `--base-url=${cli.baseUrl}`], env);
  run(playwrightBin, ['test', '-c', configPath, 'tests/responsive/screenshot.spec.ts'], env);
} else if (command === 'smoke:deployed') {
  run(playwrightBin, ['test', '-c', configPath, 'tests/responsive/deployed-smoke.spec.ts'], env);
} else {
  throw new Error(`Unknown responsive command: ${command}`);
}

