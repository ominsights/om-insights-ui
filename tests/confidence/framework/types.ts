export const AUTH_STORAGE_KEY = 'ominsights_auth';

export interface ConfidenceBaseConfig {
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
  qaBusinessArea: string;
  qaBusinessCity: string;
  qaBusinessDomain: string;
  qaBusinessName: string;
  qaBusinessSubdomain: string;
  runId: string;
  runStatePath: string;
  suiteDir: string;
  suiteName: string;
  uiBaseUrl: string;
}

export interface ConfidenceRunState extends ConfidenceBaseConfig {
  businessId: string;
  createdAt: string;
  userId: string;
}

export interface ConfidenceSuiteOptions {
  authStateFileName: string;
  businessArea: string;
  businessCity: string;
  businessDomain: string;
  businessSubdomain: string;
  defaultBusinessName: (runId: string) => string;
  defaultOwnerName: (runId: string) => string;
  defaultOwnerPassword: (runId: string) => string;
  envPrefix: string;
  runIdPrefix: string;
  suiteDir: string;
  suiteName: string;
}

export interface QaIdentity {
  accessToken: string;
  businessId: string;
  refreshToken: string;
  user: any;
  userId: string;
}

export type RunStateReader<TState extends ConfidenceRunState> = () => TState;
