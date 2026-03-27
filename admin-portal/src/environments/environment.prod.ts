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
  appName: string;
  version: string;
  features: {
    analytics: boolean;
    darkMode: boolean;
    multiLanguage: boolean;
    queryInterface: boolean;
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
  apiUrl: 'https://api.ominsights.in/v1',
  apiBaseUrl: 'https://api.ominsights.in/v1',
  contextEngineUrl: 'https://context.ominsights.in',
  appName: 'OmInsights Admin',
  version: '1.0.0',
  features: {
    analytics: true,
    darkMode: false,
    multiLanguage: false,
    queryInterface: true,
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
