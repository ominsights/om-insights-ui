import fs from 'node:fs';
import path from 'node:path';
import type { TestInfo } from '@playwright/test';
import { readRunState } from './config';

interface CheckpointResult {
  checkpoint: string;
  defects: string[];
  durationMs: number;
  status: string;
  test: string;
}

export function recordCheckpointResult(checkpoint: string, testInfo: TestInfo): void {
  const state = readRunState();
  fs.mkdirSync(state.evidenceRoot, { recursive: true });
  const filePath = path.join(state.evidenceRoot, 'checkpoint-results.json');
  const existing: CheckpointResult[] = fs.existsSync(filePath)
    ? JSON.parse(fs.readFileSync(filePath, 'utf8'))
    : [];
  const result: CheckpointResult = {
    checkpoint,
    defects: testInfo.error ? [testInfo.error.message || 'Unknown failure'] : [],
    durationMs: testInfo.duration,
    status: testInfo.status,
    test: testInfo.title,
  };
  const next = [...existing.filter((entry) => !(entry.checkpoint === checkpoint && entry.test === testInfo.title)), result];
  fs.writeFileSync(filePath, `${JSON.stringify(next, null, 2)}\n`);
  writeMarkdownReport(state, next);
}

function writeMarkdownReport(
  state: ReturnType<typeof readRunState>,
  results: CheckpointResult[]
): void {
  const checkpoints = aggregateByCheckpoint(results);
  const rows = checkpoints
    .map((entry) => {
      const defects = entry.defects.length ? entry.defects.length : '-';
      return `| ${entry.checkpoint} | ${entry.status} | ${Math.round(entry.durationMs / 1000)}s | ${defects} |`;
    })
    .join('\n');
  const defects = checkpoints
    .flatMap((entry, index) =>
      entry.defects.map((defect) => `| LMC-${String(index + 1).padStart(3, '0')} | ${entry.checkpoint} | ${defect.replace(/\n/g, ' ')} |`)
    )
    .join('\n');

  fs.writeFileSync(
    path.join(state.evidenceRoot, 'CP_REPORT.md'),
    [
      '# Legal Matter Confidence Report',
      '',
      `Run: ${state.createdAt}`,
      `Run ID: ${state.runId}`,
      `CNR: ${state.primaryCnr}`,
      `Business ID: ${state.businessId}`,
      '',
      '## Results',
      '',
      '| CP | Status | Duration | Defects |',
      '|----|--------|----------|---------|',
      rows || '| - | - | - | - |',
      '',
      '## Defects Found',
      '',
      '| ID | CP | Description |',
      '|----|----|-------------|',
      defects || '| - | - | - |',
      '',
      '## Evidence',
      '',
      `Evidence root: ${state.evidenceRoot}`,
      '',
    ].join('\n')
  );
}

function aggregateByCheckpoint(results: CheckpointResult[]): CheckpointResult[] {
  const grouped = new Map<string, CheckpointResult>();
  for (const result of results) {
    const current = grouped.get(result.checkpoint);
    if (!current) {
      grouped.set(result.checkpoint, {
        ...result,
        status: result.status === 'passed' ? 'PASS' : result.status.toUpperCase(),
      });
      continue;
    }
    current.durationMs += result.durationMs;
    current.defects.push(...result.defects);
    if (result.status !== 'passed') {
      current.status = result.status.toUpperCase();
    }
  }
  return [...grouped.values()].sort((a, b) => checkpointNumber(a.checkpoint) - checkpointNumber(b.checkpoint));
}

function checkpointNumber(checkpoint: string): number {
  const match = /^cp(\d+)/i.exec(checkpoint);
  return match ? Number(match[1]) : Number.MAX_SAFE_INTEGER;
}
