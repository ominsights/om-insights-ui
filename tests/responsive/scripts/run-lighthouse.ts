import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const distDir = path.resolve(root, 'dist/om-insights-ui/browser');
const outDir = path.resolve(root, 'test-results/responsive/lighthouse');
const port = Number(process.env['LIGHTHOUSE_PORT'] ?? 4210);
const url = process.env['LIGHTHOUSE_URL'] ?? `http://127.0.0.1:${port}`;

if (!fs.existsSync(distDir)) {
  throw new Error('Production browser dist not found. Run ng build --configuration=production first.');
}

fs.mkdirSync(outDir, { recursive: true });

const server = spawn(path.resolve(root, 'node_modules/.bin/http-server'), [distDir, '-p', String(port), '-s', '-c-1'], {
  cwd: root,
  stdio: 'ignore',
  shell: process.platform === 'win32',
});

function cleanup(): void {
  server.kill();
}

process.on('exit', cleanup);
process.on('SIGINT', () => {
  cleanup();
  process.exit(130);
});

await new Promise((resolve) => setTimeout(resolve, 1500));

const scores: Array<{ performance: number; cls: number }> = [];
for (let i = 1; i <= 3; i += 1) {
  const outputPath = path.join(outDir, `run-${i}.json`);
  const result = spawnSync(
    path.resolve(root, 'node_modules/.bin/lighthouse'),
    [
      url,
      '--quiet',
      '--port=9222',
      '--chrome-flags=--headless=new --no-sandbox',
      '--form-factor=mobile',
      '--screenEmulation.mobile=true',
      '--screenEmulation.width=390',
      '--screenEmulation.height=844',
      '--screenEmulation.deviceScaleFactor=3',
      '--output=json',
      `--output-path=${outputPath}`,
    ],
    { cwd: root, stdio: 'inherit', shell: process.platform === 'win32' }
  );

  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }

  const report = JSON.parse(fs.readFileSync(outputPath, 'utf8'));
  scores.push({
    performance: Math.round((report.categories.performance.score ?? 0) * 100),
    cls: Number(report.audits['cumulative-layout-shift']?.numericValue ?? 999),
  });
}

scores.sort((a, b) => a.performance - b.performance);
const median = scores[1];
console.log(`Lighthouse median performance=${median.performance}, CLS=${median.cls}`);

if (median.performance < 80) {
  throw new Error(`Lighthouse performance below 80: ${median.performance}`);
}
if (median.cls >= 0.1) {
  throw new Error(`CLS must be below 0.1: ${median.cls}`);
}

cleanup();
process.exit(0);
