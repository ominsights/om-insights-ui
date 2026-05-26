import fs from 'node:fs';
import path from 'node:path';

export const PRIMARY_CNR = 'APGU170000142019';
export const AUTH_STORAGE_KEY = 'ominsights_auth';

const SUITE_DIR = path.resolve('tests/verticals/legal/matter-confidence');
const AUTH_DIR = path.join(SUITE_DIR, '.auth');
const RUN_STATE_PATH = path.join(AUTH_DIR, 'run-state.json');

export interface MatterConfidenceConfig {
  allowProdE2e: boolean;
  apiBaseUrl: string;
  authStatePath: string;
  bsBaseUrl: string;
  bsEnvFile: string;
  evidenceRoot: string;
  fileProcessingBaseUrl: string;
  mongoDatabase: string;
  mongodbUri: string;
  ownerEmail: string;
  ownerName: string;
  ownerPassword: string;
  ownerPhone: string;
  primaryCnr: string;
  qaBusinessName: string;
  requireLiveProvider: boolean;
  runId: string;
  runStatePath: string;
  uiBaseUrl: string;
}

export interface MatterConfidenceRunState extends MatterConfidenceConfig {
  businessId: string;
  createdAt: string;
  userId: string;
}

export function resolveConfig(): MatterConfidenceConfig {
  const envFile = process.env['BS_ENV_FILE'] || '../om-insights-business-service/.env';
  const bsEnv = readEnvFile(path.resolve(envFile));
  const runId = sanitizeRunId(process.env['LMC_RUN_ID'] || newRunId());
  const ownerEmail = (process.env['LMC_OWNER_EMAIL'] || `lmc+${runId}@example.test`).toLowerCase();
  const ownerPhone = process.env['LMC_OWNER_PHONE'] || phoneForRun(runId);
  const ownerPassword = process.env['LMC_OWNER_PASSWORD'] || `MatterReady#${runId.slice(-6)}1Aa`;
  const bsBaseUrl = stripTrailingSlash(process.env['BS_BASE_URL'] || process.env['LMC_BS_BASE_URL'] || 'http://127.0.0.1:8005');
  const uiBaseUrl = stripTrailingSlash(
    process.env['PLAYWRIGHT_BASE_URL'] || process.env['LMC_UI_BASE_URL'] || 'http://127.0.0.1:4200'
  );
  const mongodbUri = process.env['MONGODB_URI'] || bsEnv['MONGODB_URI'] || '';
  const mongoDatabase = process.env['MONGODB_DATABASE'] || bsEnv['MONGODB_DATABASE'] || 'business-service';
  const evidenceRoot = path.resolve(process.env['LMC_EVIDENCE_ROOT'] || `evidence/${runId}`);
  const fileProcessingBaseUrl = stripTrailingSlash(
    process.env['LMC_FP_BASE_URL'] || process.env['FILE_PROCESSING_BASE_URL'] || 'http://127.0.0.1:8002'
  );

  return {
    allowProdE2e: process.env['ALLOW_PROD_E2E'] === 'true',
    apiBaseUrl: `${stripVersionSuffix(bsBaseUrl)}/v1`,
    authStatePath: path.join(AUTH_DIR, 'owner-with-legal-business.json'),
    bsBaseUrl: stripVersionSuffix(bsBaseUrl),
    bsEnvFile: path.resolve(envFile),
    evidenceRoot,
    fileProcessingBaseUrl,
    mongoDatabase,
    mongodbUri,
    ownerEmail,
    ownerName: process.env['LMC_OWNER_NAME'] || `LMC Lawyer ${runId.slice(-5)}`,
    ownerPassword,
    ownerPhone,
    primaryCnr: process.env['LMC_PRIMARY_CNR'] || PRIMARY_CNR,
    qaBusinessName: process.env['LMC_BUSINESS_NAME'] || `LMC ${runId.slice(-6)} Legal QA`,
    requireLiveProvider: process.env['LMC_REQUIRE_LIVE_PROVIDER'] === 'true',
    runId,
    runStatePath: RUN_STATE_PATH,
    uiBaseUrl,
  };
}

export function assertProductionSafety(config: MatterConfidenceConfig): void {
  const failures: string[] = [];

  if (!isLocalUrl(config.bsBaseUrl) && !config.allowProdE2e) {
    failures.push('BS_BASE_URL must be localhost/127.0.0.1 unless ALLOW_PROD_E2E=true.');
  }

  if (!isLocalUrl(config.fileProcessingBaseUrl) && !config.allowProdE2e) {
    failures.push('FILE_PROCESSING_BASE_URL/LMC_FP_BASE_URL must be localhost/127.0.0.1 unless ALLOW_PROD_E2E=true.');
  }

  if (!config.mongodbUri) {
    failures.push('MONGODB_URI is required from environment or BS_ENV_FILE.');
  } else if (looksProductionMongoTarget(config.mongodbUri, config.mongoDatabase) && !config.allowProdE2e) {
    failures.push('MONGODB_URI/MONGODB_DATABASE looks production-like; set a QA DB or ALLOW_PROD_E2E=true intentionally.');
  }

  if (failures.length > 0) {
    throw new Error(`Legal matter confidence safety gate failed:\n- ${failures.join('\n- ')}`);
  }
}

export function ensureAuthDir(): void {
  fs.mkdirSync(AUTH_DIR, { recursive: true });
}

export function writeRunState(state: MatterConfidenceRunState): void {
  ensureAuthDir();
  fs.writeFileSync(RUN_STATE_PATH, JSON.stringify(state, null, 2));
}

export function readRunState(): MatterConfidenceRunState {
  if (!fs.existsSync(RUN_STATE_PATH)) {
    throw new Error(`Missing legal matter confidence run state: ${RUN_STATE_PATH}`);
  }
  return JSON.parse(fs.readFileSync(RUN_STATE_PATH, 'utf8')) as MatterConfidenceRunState;
}

export function stripTrailingSlash(value: string): string {
  return value.replace(/\/+$/, '');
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

function newRunId(): string {
  return `lmc_${new Date().toISOString().replace(/\D/g, '').slice(0, 14)}_${Math.random()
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
