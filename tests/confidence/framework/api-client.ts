import { stripTrailingSlash } from './suite-config';
import type { ConfidenceBaseConfig, ConfidenceRunState, RunStateReader } from './types';

export interface ApiTrace {
  body?: unknown;
  method: string;
  name: string;
  response: unknown;
  status: number;
  url: string;
}

export interface ApiRequestOptions {
  body?: unknown;
  checkpoint?: string;
  config?: Pick<ConfidenceBaseConfig, 'apiBaseUrl' | 'bsBaseUrl'>;
  method?: string;
  name?: string;
  root?: boolean;
  token?: string;
}

export interface ApiClient {
  apiRequest: (path: string, options?: ApiRequestOptions) => Promise<any>;
  authMe: (token: string, config?: Pick<ConfidenceBaseConfig, 'apiBaseUrl' | 'bsBaseUrl'>) => Promise<any>;
  extractTokenData: (response: any) => { accessToken: string; refreshToken: string; user: any };
  fileProcessingHealthTrace: (config: ConfidenceBaseConfig, checkpoint: string) => Promise<void>;
  healthTrace: (config: ConfidenceBaseConfig, checkpoint: string) => Promise<void>;
  login: (
    email: string,
    password: string,
    config?: Pick<ConfidenceBaseConfig, 'apiBaseUrl' | 'bsBaseUrl'>
  ) => Promise<{ accessToken: string; refreshToken: string; user: any }>;
}

export interface ApiClientOptions<TState extends ConfidenceRunState> {
  readRunState: RunStateReader<TState>;
  sanitizeForEvidence: (value: unknown) => unknown;
  writeEvidence: (checkpoint: string, name: string, value: unknown) => string;
}

export function createApiClient<TState extends ConfidenceRunState>(clientOptions: ApiClientOptions<TState>): ApiClient {
  async function apiRequest(path: string, options: ApiRequestOptions = {}): Promise<any> {
    const state = options.config || clientOptions.readRunState();
    const method = options.method || (options.body ? 'POST' : 'GET');
    const baseUrl = options.root ? state.bsBaseUrl : state.apiBaseUrl;
    const url = `${stripTrailingSlash(baseUrl)}${path.startsWith('/') ? path : `/${path}`}`;
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (options.body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }
    if (options.token) {
      headers.Authorization = `Bearer ${options.token}`;
    }

    const response = await fetch(url, {
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      headers,
      method,
    });
    const text = await response.text();
    const payload = text ? parseJson(text) : null;

    if (options.checkpoint && options.name) {
      clientOptions.writeEvidence(options.checkpoint, `${options.name}.api-trace.json`, sanitizeTrace({
        body: options.body,
        method,
        name: options.name,
        response: payload,
        status: response.status,
        url,
      }));
    }

    if (!response.ok) {
      throw new Error(`${method} ${url} failed with ${response.status}: ${text.slice(0, 500)}`);
    }
    return payload;
  }

  async function healthTrace(config: ConfidenceBaseConfig, checkpoint: string): Promise<void> {
    const health = await rawGet(`${config.bsBaseUrl}/health`);
    const ready = await rawGet(`${config.bsBaseUrl}/health/ready`);
    clientOptions.writeEvidence(checkpoint, 'business-service-health.api-trace.json', clientOptions.sanitizeForEvidence({ health, ready }));
  }

  async function fileProcessingHealthTrace(config: ConfidenceBaseConfig, checkpoint: string): Promise<void> {
    const health = await rawGet(`${config.fileProcessingBaseUrl}/health`);
    clientOptions.writeEvidence(checkpoint, 'file-processing-health.api-trace.json', clientOptions.sanitizeForEvidence({ health }));
    if (health.status !== 200 || (health.body as any)?.status !== 'ok') {
      throw new Error(`File Processing health check failed at ${health.url} with status ${health.status}.`);
    }
  }

  function extractTokenData(response: any): { accessToken: string; refreshToken: string; user: any } {
    const data = response?.data ?? response;
    const accessToken = data?.access_token;
    const refreshToken = data?.refresh_token;
    const user = data?.user;
    if (!accessToken || !refreshToken || !user) {
      throw new Error('Auth response did not include access_token, refresh_token, and user.');
    }
    return { accessToken, refreshToken, user };
  }

  async function login(
    email: string,
    password: string,
    config?: Pick<ConfidenceBaseConfig, 'apiBaseUrl' | 'bsBaseUrl'>
  ): Promise<{ accessToken: string; refreshToken: string; user: any }> {
    return extractTokenData(await apiRequest('/auth/login', {
      body: { email, password },
      config,
      method: 'POST',
    }));
  }

  async function authMe(token: string, config?: Pick<ConfidenceBaseConfig, 'apiBaseUrl' | 'bsBaseUrl'>): Promise<any> {
    const response = await apiRequest('/auth/me', { config, token });
    return response?.data ?? response;
  }

  function sanitizeTrace(trace: ApiTrace): ApiTrace {
    return clientOptions.sanitizeForEvidence(removeSecretFields(trace)) as ApiTrace;
  }

  return {
    apiRequest,
    authMe,
    extractTokenData,
    fileProcessingHealthTrace,
    healthTrace,
    login,
  };
}

async function rawGet(url: string): Promise<{ body: unknown; status: number; url: string }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5_000);
  try {
    const response = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    const text = await response.text();
    return { body: text ? parseJson(text) : null, status: response.status, url };
  } finally {
    clearTimeout(timeout);
  }
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function removeSecretFields(value: unknown): unknown {
  if (!value || typeof value !== 'object') {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map(removeSecretFields);
  }
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>).map(([key, raw]) => {
      if (/(access_token|refresh_token|token|authorization|password|secret|api_key|key_id|key_secret)/i.test(key)) {
        return [key, '[redacted]'];
      }
      return [key, removeSecretFields(raw)];
    })
  );
}
