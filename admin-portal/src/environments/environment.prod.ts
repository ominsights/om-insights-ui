/**
 * Production Environment Configuration
 * Swapped in at build time via angular.json fileReplacements.
 * This file completely replaces environment.ts — do NOT import from environment.ts.
 */

export interface Environment {
  production: boolean;
  apiUrl: string;
  apiBaseUrl: string;
  contextEngineUrl: string;
  ceApiKey: string;
  appName: string;
  version: string;
  features: {
    analytics: boolean;
    darkMode: boolean;
    multiLanguage: boolean;
    queryInterface: boolean;
    customToolAuthoring: boolean;
    toolRequests: boolean;
  };
  timeouts: {
    default: number;
    upload: number;
    longPolling: number;
  };
  pagination: {
    defaultPageSize: number;
    pageSizeOptions: number[];
  };
}

export const environment: Environment = {
  production: true,
  // P0A: These URLs are set at build time via CI/CD environment variables.
  // Before custom domain (P1), use the API Gateway auto-generated URL.
  // Example: https://abc123.execute-api.ap-south-1.amazonaws.com
  // CI/CD replaces these placeholders, or update manually after first infra deploy.
  apiUrl: 'https://eb7o5qf02e.execute-api.ap-south-1.amazonaws.com/v1',
  apiBaseUrl: 'https://eb7o5qf02e.execute-api.ap-south-1.amazonaws.com/v1',
  contextEngineUrl: 'https://eb7o5qf02e.execute-api.ap-south-1.amazonaws.com',
  // CE API key for authenticating context-engine requests.
  // Set this to the value stored in Secrets Manager: ominsights/prod/ce-api-key
  // Must match the CE_API_KEY env var on the ECS task definition.
  ceApiKey: 'R9MrMomROpH8lSBdjzdQF5XafDdzGOgiC2FvEIBbSHUo6qt673pgN7Yn3FG0piXe',
  appName: 'OmInsights Admin',
  version: '1.0.0',
  features: {
    analytics: true,
    darkMode: false,
    multiLanguage: false,
    queryInterface: true,
    customToolAuthoring: false,
    toolRequests: true,
  },
  timeouts: {
    default: 30000,
    upload: 120000,
    longPolling: 60000,
  },
  pagination: {
    defaultPageSize: 10,
    pageSizeOptions: [10, 25, 50, 100],
  },
};
