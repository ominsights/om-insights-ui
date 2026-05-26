import fs from 'node:fs';
import path from 'node:path';
import type { Page } from '@playwright/test';
import type { ConfidenceRunState, RunStateReader } from './types';

export interface ConsoleIssue {
  location?: string;
  text: string;
  type: string;
}

export interface EvidenceTools {
  assertNoConsoleErrors: (checkpoint: string, issues: ConsoleIssue[]) => void;
  attachConsoleCollector: (page: Page) => ConsoleIssue[];
  checkpointDir: (checkpoint: string) => string;
  sanitizeForEvidence: (value: unknown) => unknown;
  screenshotEvidence: (page: Page, checkpoint: string, name?: string) => Promise<string>;
  writeEvidence: (checkpoint: string, name: string, value: unknown) => string;
}

export function createEvidenceTools<TState extends ConfidenceRunState>(readRunState: RunStateReader<TState>): EvidenceTools {
  function checkpointDir(checkpoint: string): string {
    const state = readRunState();
    const dir = path.join(state.evidenceRoot, checkpoint);
    fs.mkdirSync(dir, { recursive: true });
    return dir;
  }

  function writeEvidence(checkpoint: string, name: string, value: unknown): string {
    const filePath = path.join(checkpointDir(checkpoint), name);
    fs.writeFileSync(filePath, `${JSON.stringify(sanitizeForEvidence(value), null, 2)}\n`);
    return filePath;
  }

  async function screenshotEvidence(page: Page, checkpoint: string, name = 'final-ui-state.png'): Promise<string> {
    const filePath = path.join(checkpointDir(checkpoint), name);
    await page.screenshot({ fullPage: true, path: filePath });
    return filePath;
  }

  function assertNoConsoleErrors(checkpoint: string, issues: ConsoleIssue[]): void {
    writeEvidence(checkpoint, 'browser-console-errors.json', issues);
    if (issues.length > 0) {
      throw new Error(`${checkpoint} browser console errors:\n${issues.map((issue) => `- ${issue.text}`).join('\n')}`);
    }
  }

  return {
    assertNoConsoleErrors,
    attachConsoleCollector,
    checkpointDir,
    sanitizeForEvidence,
    screenshotEvidence,
    writeEvidence,
  };
}

export function sanitizeForEvidence(value: unknown): unknown {
  if (value === undefined) {
    return null;
  }
  return JSON.parse(
    JSON.stringify(value, (_key, raw) => {
      if (raw && typeof raw === 'object' && typeof raw.toHexString === 'function') {
        return raw.toHexString();
      }
      if (raw instanceof Date) {
        return raw.toISOString();
      }
      return raw;
    }),
    (_key, raw) => redactSecrets(raw)
  );
}

function redactSecrets(value: unknown): unknown {
  if (typeof value !== 'string') {
    return value;
  }
  if (/bearer\s+[a-z0-9._-]+/i.test(value)) {
    return value.replace(/bearer\s+[a-z0-9._-]+/gi, 'Bearer [redacted]');
  }
  if (/eyJ[a-zA-Z0-9._-]+/.test(value)) {
    return '[redacted-jwt]';
  }
  if (value.length > 24 && /[A-Za-z0-9+/=_-]{24,}/.test(value) && /(token|secret|key|password)/i.test(value)) {
    return '[redacted]';
  }
  return value;
}

export function attachConsoleCollector(page: Page): ConsoleIssue[] {
  const issues: ConsoleIssue[] = [];
  page.on('console', (message) => {
    if (message.type() !== 'error') {
      return;
    }
    issues.push({
      location: message.location().url,
      text: message.text(),
      type: message.type(),
    });
  });
  page.on('pageerror', (error) => {
    issues.push({
      text: error.message,
      type: 'pageerror',
    });
  });
  return issues;
}
