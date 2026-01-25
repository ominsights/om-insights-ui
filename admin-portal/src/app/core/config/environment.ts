/**
 * Environment Configuration
 * Centralized configuration management
 */

export interface Environment {
  production: boolean;
  apiBaseUrl: string;
  contextEngineUrl: string;  // Context Engine for AI queries
  appName: string;
  version: string;
  
  // Feature flags
  features: {
    analytics: boolean;
    darkMode: boolean;
    multiLanguage: boolean;
    queryInterface: boolean;  // Enable query interface on dashboard
    toolRequests: boolean;    // Enable tool request feature
  };
  
  // API timeouts (ms)
  timeouts: {
    default: number;
    upload: number;
    longPolling: number;
  };
  
  // Pagination defaults
  pagination: {
    defaultPageSize: number;
    pageSizeOptions: number[];
  };
  
  // OTP configuration
  otp: {
    length: number;
    expiryMinutes: number;
    maxAttempts: number;
    resendCooldownSeconds: number;
  };
}

// Development environment
export const environment: Environment = {
  production: false,
  apiBaseUrl: 'http://localhost:8005/v1',
  contextEngineUrl: 'http://localhost:8000',
  appName: 'OmInsights Admin',
  version: '1.0.0',
  
  features: {
    analytics: false,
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
  
  otp: {
    length: 6,
    expiryMinutes: 10,
    maxAttempts: 3,
    resendCooldownSeconds: 60,
  },
};

// Production environment override
export const productionEnvironment: Environment = {
  ...environment,
  production: true,
  apiBaseUrl: 'https://api.ominsights.in/v1',
  contextEngineUrl: 'https://context.ominsights.in',
  
  features: {
    analytics: true,
    darkMode: false,
    multiLanguage: false,
    queryInterface: true,
    toolRequests: true,
  },
};

// Get current environment based on build
export function getEnvironment(): Environment {
  // In a real app, this would be determined at build time
  // For now, we'll use a simple check
  if (typeof window !== 'undefined' && window.location.hostname !== 'localhost') {
    return productionEnvironment;
  }
  return environment;
}
