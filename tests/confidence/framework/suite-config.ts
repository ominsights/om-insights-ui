import fs from 'node:fs';
import path from 'node:path';
import type { ConfidenceBaseConfig, ConfidenceRunState, ConfidenceSuiteOptions } from './types';

export function resolveBaseConfig(options: ConfidenceSuiteOptions): ConfidenceBaseConfig {
  const env = envReader(options.envPrefix);
  const envFile = env('BS_ENV_FILE') || process.env['BS_ENV_FILE'] || '../om-insights-business-service/.env';
  const bsEnv = readEnvFile(path.resolve(envFile));
  const runId = sanitizeRunId(env('RUN_ID') || newRunId(options.runIdPrefix));
  const ownerEmail = (env('OWNER_EMAIL') || `${options.runIdPrefix}+${runId}@example.test`).toLowerCase();
  const ownerPhone = env('OWNER_PHONE') || phoneForRun(runId);
  const ownerPassword = env('OWNER_PASSWORD') || options.defaultOwnerPassword(runId);
  const bsBaseUrl = stripTrailingSlash(
    process.env['BS_BASE_URL'] || env('BS_BASE_URL') || 'http://127.0.0.1:8005'
  );
  const uiBaseUrl = stripTrailingSlash(
    process.env['PLAYWRIGHT_BASE_URL'] || env('UI_BASE_URL') || 'http://127.0.0.1:4200'
  );
  const mongodbUri = process.env['MONGODB_URI'] || env('MONGODB_URI') || bsEnv['MONGODB_URI'] || '';
  const mongoDatabase = process.env['MONGODB_DATABASE'] || env('MONGODB_DATABASE') || bsEnv['MONGODB_DATABASE'] || 'business-service';
  const evidenceRoot = path.resolve(env('EVIDENCE_ROOT') || `evidence/${runId}`);
  const fileProcessingBaseUrl = stripTrailingSlash(
    env('FP_BASE_URL') || process.env['FILE_PROCESSING_BASE_URL'] || 'http://127.0.0.1:8002'
  );
  const authDir = path.join(options.suiteDir, '.auth');

  return {
    allowProdE2e: process.env['ALLOW_PROD_E2E'] === 'true',
    apiBaseUrl: `${stripVersionSuffix(bsBaseUrl)}/v1`,
    authStatePath: path.join(authDir, options.authStateFileName),
    bsBaseUrl: stripVersionSuffix(bsBaseUrl),
    bsEnvFile: path.resolve(envFile),
    evidenceRoot,
    fileProcessingBaseUrl,
    mongoDatabase,
    mongodbUri,
    ownerEmail,
    ownerName: env('OWNER_NAME') || options.defaultOwnerName(runId),
    ownerPassword,
    ownerPhone,
    qaBusinessArea: env('BUSINESS_AREA') || options.businessArea,
    qaBusinessCity: env('BUSINESS_CITY') || options.businessCity,
    qaBusinessDomain: env('BUSINESS_DOMAIN') || options.businessDomain,
    qaBusinessName: env('BUSINESS_NAME') || options.defaultBusinessName(runId),
    qaBusinessSubdomain: env('BUSINESS_SUBDOMAIN') || options.businessSubdomain,
    runId,
    runStatePath: path.join(authDir, 'run-state.json'),
    suiteDir: options.suiteDir,
    suiteName: options.suiteName,
    uiBaseUrl,
  };
}

export function assertProductionSafety(config: ConfidenceBaseConfig): void {
  const failures: string[] = [];

  if (!isLocalUrl(config.bsBaseUrl) && !config.allowProdE2e) {
    failures.push('BS_BASE_URL must be localhost/127.0.0.1 unless ALLOW_PROD_E2E=true.');
  }

  if (!isLocalUrl(config.fileProcessingBaseUrl) && !config.allowProdE2e) {
    failures.push('FILE_PROCESSING_BASE_URL or suite FP base URL must be localhost/127.0.0.1 unless ALLOW_PROD_E2E=true.');
  }

  if (!config.mongodbUri) {
    failures.push('MONGODB_URI is required from environment or BS_ENV_FILE.');
  } else if (looksProductionMongoTarget(config.mongodbUri, config.mongoDatabase) && !config.allowProdE2e) {
    failures.push('MONGODB_URI/MONGODB_DATABASE looks production-like; set a QA DB or ALLOW_PROD_E2E=true intentionally.');
  }

  if (failures.length > 0) {
    throw new Error(`${config.suiteName} safety gate failed:\n- ${failures.join('\n- ')}`);
  }
}

export function ensureAuthDir(config: Pick<ConfidenceBaseConfig, 'runStatePath'>): void {
  fs.mkdirSync(path.dirname(config.runStatePath), { recursive: true });
}

export function writeRunState<TState extends ConfidenceRunState>(state: TState): void {
  ensureAuthDir(state);
  fs.writeFileSync(state.runStatePath, `${JSON.stringify(state, null, 2)}\n`);
}

export function readRunStateFromPath<TState extends ConfidenceRunState>(runStatePath: string, suiteName: string): TState {
  if (!fs.existsSync(runStatePath)) {
    throw new Error(`Missing ${suiteName} run state: ${runStatePath}`);
  }
  return JSON.parse(fs.readFileSync(runStatePath, 'utf8')) as TState;
}

export function stripTrailingSlash(value: string): string {
  return value.replace(/\/+$/, '');
}

function envReader(prefix: string): (name: string) => string | undefined {
  return (name: string) => process.env[`${prefix}_${name}`];
}

function stripVersionSuffix(value: string): string {
  return stripTrailingSlash(value).replace(/\/v1$/, '');
}

function isLocalUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return ['localhost', '127.0.0.1', '::1'].includes(url.hostname);
  } catch {
    return false;
  }
}

function looksProductionMongoTarget(uri: string, database: string): boolean {
  const target = safeMongoTarget(uri);
  const productionName = /(^|[-_.])(prod|production|live|customer|customers)([-_.]|$)/i;
  return productionName.test(target) || productionName.test(database);
}

function safeMongoTarget(uri: string): string {
  const withoutCredentials = uri.replace(/\/\/[^/@]+@/, '//');
  try {
    const url = new URL(withoutCredentials);
    return `${url.protocol}//${url.host}`;
  } catch {
    return withoutCredentials;
  }
}

function readEnvFile(filePath: string): Record<string, string> {
  if (!fs.existsSync(filePath)) {
    return {};
  }
  return fs.readFileSync(filePath, 'utf8').split(/\r?\n/).reduce<Record<string, string>>((acc, line) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) {
      return acc;
    }
    const separator = trimmed.indexOf('=');
    if (separator <= 0) {
      return acc;
    }
    const key = trimmed.slice(0, separator).trim();
    const value = trimmed.slice(separator + 1).trim().replace(/^['"]|['"]$/g, '');
    acc[key] = value;
    return acc;
  }, {});
}

function newRunId(prefix: string): string {
  return `${prefix}_${new Date().toISOString().replace(/\D/g, '').slice(0, 14)}_${Math.random()
    .toString(36)
    .slice(2, 8)}`;
}

function sanitizeRunId(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9_+-]/g, '_').slice(0, 48);
}

function phoneForRun(runId: string): string {
  let hash = 0;
  for (const char of runId) {
    hash = (hash * 31 + char.charCodeAt(0)) % 1_000_000_000;
  }
  return `9${hash.toString().padStart(9, '0').slice(0, 9)}`;
}
