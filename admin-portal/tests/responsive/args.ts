import type { ResponsiveMode, ScreenshotSet } from './types';

export interface ResponsiveCliArgs {
  command?: string;
  mode: ResponsiveMode;
  set: ScreenshotSet;
  baseUrl: string;
  warnUnmatched: boolean;
}

export function parseResponsiveArgs(argv = process.argv.slice(2)): ResponsiveCliArgs {
  const args = new Map<string, string | boolean>();
  const positional: string[] = [];

  for (const arg of argv) {
    if (!arg.startsWith('--')) {
      positional.push(arg);
      continue;
    }

    const [key, value] = arg.slice(2).split('=');
    args.set(key, value ?? true);
  }

  const mode = String(args.get('mode') ?? process.env['RESPONSIVE_MODE'] ?? 'mock') as ResponsiveMode;
  const set = String(args.get('set') ?? process.env['SCREENSHOT_SET'] ?? 'current') as ScreenshotSet;
  const baseUrl = String(
    args.get('base-url') ??
      process.env['PLAYWRIGHT_BASE_URL'] ??
      process.env['DEPLOY_URL'] ??
      'http://127.0.0.1:4200'
  );

  if (!['mock', 'live', 'deployed'].includes(mode)) {
    throw new Error(`Unsupported responsive mode: ${mode}`);
  }

  if (!['baseline', 'current'].includes(set)) {
    throw new Error(`Unsupported screenshot set: ${set}`);
  }

  return {
    command: positional[0],
    mode,
    set,
    baseUrl,
    warnUnmatched: args.has('warn-unmatched') || process.env['RESPONSIVE_MOCK_WARN_UNMATCHED'] === '1',
  };
}
