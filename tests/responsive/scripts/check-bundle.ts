import fs from 'node:fs';
import path from 'node:path';

const baselinePath = path.resolve(process.cwd(), 'tests/responsive/baselines/dist-stats-baseline.json');
const currentCandidates = [
  path.resolve(process.cwd(), 'dist/om-insights-ui/stats.json'),
  path.resolve(process.cwd(), 'dist/om-insights-ui/browser/stats.json'),
];

function readJson(filePath: string): any {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Missing stats file: ${filePath}`);
  }
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function findCurrentStats(): string {
  const found = currentCandidates.find((candidate) => fs.existsSync(candidate));
  if (!found) {
    throw new Error('No current Angular stats file found. Run CI=1 npx ng build --configuration=production --stats-json --progress=false first.');
  }
  return found;
}

function chunkSizes(stats: any): Record<string, number> {
  const result: Record<string, number> = {};

  if (Array.isArray(stats.chunks)) {
    for (const chunk of stats.chunks) {
      const name = String(chunk.names?.[0] ?? chunk.id ?? chunk.files?.[0] ?? 'unknown');
      const size = Number(chunk.size ?? 0);
      if (size > 0) result[name] = size;
    }
  }

  if (Array.isArray(stats.assets)) {
    for (const asset of stats.assets) {
      const name = String(asset.name ?? '');
      if (name.endsWith('.js')) {
        result[name] = Number(asset.size ?? 0);
      }
    }
  }

  if (stats.outputs && typeof stats.outputs === 'object') {
    for (const [name, output] of Object.entries<any>(stats.outputs)) {
      if (name.endsWith('.js') || name.endsWith('.css')) {
        const stableName = String(output.entryPoint ?? name).replace(/^dist\/om-insights-ui\//, '');
        result[stableName] = Number(output.bytes ?? 0);
      }
    }
  }

  return result;
}

const baseline = chunkSizes(readJson(baselinePath));
const current = chunkSizes(readJson(findCurrentStats()));
const rows = Object.entries(current).map(([name, bytes]) => {
  const oldBytes = baseline[name] ?? 0;
  const delta = bytes - oldBytes;
  const pct = oldBytes > 0 ? (delta / oldBytes) * 100 : 0;
  return { name, oldBytes, bytes, delta, pct };
});

console.table(rows.map((row) => ({
  chunk: row.name,
  baseline: row.oldBytes,
  current: row.bytes,
  delta: row.delta,
  pct: `${row.pct.toFixed(1)}%`,
})));

const failures = rows.filter((row) => {
  const lower = row.name.toLowerCase();
  const isAskAi = lower.includes('owner-chat') || lower.includes('chat');
  return isAskAi && row.oldBytes > 0 && row.pct > 15;
});

if (failures.length > 0) {
  throw new Error(`Bundle budget failed: ${failures.map((row) => `${row.name} +${row.pct.toFixed(1)}%`).join(', ')}`);
}

console.log('Bundle budget check passed.');
