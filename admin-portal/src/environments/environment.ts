/**
 * Development Environment Configuration
 * All environment-specific values consolidated here.
 * Production values are in environment.prod.ts (swapped at build time via angular.json fileReplacements).
 */

export interface Environment {
  production: boolean;
  apiUrl: string;           // Used by AuthService
  apiBaseUrl: string;       // Alias for apiUrl — used by ApiService
  appName: string;
  version: string;
  features: {
    analytics: boolean;
    darkMode: boolean;
    multiLanguage: boolean;
    queryInterface: boolean;
    customToolAuthoring: boolean;
    demoLogin: boolean;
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
  demoCredentials?: {
    email: string;
    password: string;
  };
}

export const environment: Environment = {
  production: false,
  apiUrl: 'http://localhost:8005/v1',
  apiBaseUrl: 'http://localhost:8005/v1',  // Same as apiUrl — for ApiService compatibility
  appName: 'OmInsights Admin',
  version: '1.0.0',
  features: {
    analytics: false,
    darkMode: false,
    multiLanguage: false,
    queryInterface: true,
    customToolAuthoring: true,
    demoLogin: true,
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
  demoCredentials: {
    email: 'legal.demo@omtest.com',
    password: 'DemoLegal123',
  },
};
