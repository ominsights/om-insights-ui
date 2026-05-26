import { readRunState, type MatterConfidenceConfig, stripTrailingSlash } from './config';
import { sanitizeForEvidence, writeEvidence } from './evidence';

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
  config?: Pick<MatterConfidenceConfig, 'apiBaseUrl' | 'bsBaseUrl'>;
  method?: string;
  name?: string;
  root?: boolean;
  token?: string;
}

export async function apiRequest(path: string, options: ApiRequestOptions = {}): Promise<any> {
  const state = options.config || readRunState();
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
    writeEvidence(options.checkpoint, `${options.name}.api-trace.json`, sanitizeTrace({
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

export async function healthTrace(config: MatterConfidenceConfig, checkpoint: string): Promise<void> {
  const health = await rawGet(`${config.bsBaseUrl}/health`);
  const ready = await rawGet(`${config.bsBaseUrl}/health/ready`);
  writeEvidence(checkpoint, 'business-service-health.api-trace.json', sanitizeForEvidence({ health, ready }));
}

export async function fileProcessingHealthTrace(config: MatterConfidenceConfig, checkpoint: string): Promise<void> {
  const health = await rawGet(`${config.fileProcessingBaseUrl}/health`);
  writeEvidence(checkpoint, 'file-processing-health.api-trace.json', sanitizeForEvidence({ health }));
  if (health.status !== 200 || (health.body as any)?.status !== 'ok') {
    throw new Error(`File Processing health check failed at ${health.url} with status ${health.status}.`);
  }
}

export function extractTokenData(response: any): { accessToken: string; refreshToken: string; user: any } {
  const data = response?.data ?? response;
  const accessToken = data?.access_token;
  const refreshToken = data?.refresh_token;
  const user = data?.user;
  if (!accessToken || !refreshToken || !user) {
    throw new Error('Auth response did not include access_token, refresh_token, and user.');
  }
  return { accessToken, refreshToken, user };
}

export async function login(
  email: string,
  password: string,
  config?: Pick<MatterConfidenceConfig, 'apiBaseUrl' | 'bsBaseUrl'>
): Promise<{ accessToken: string; refreshToken: string; user: any }> {
  return extractTokenData(await apiRequest('/auth/login', {
    body: { email, password },
    config,
    method: 'POST',
  }));
}

export async function authMe(token: string, config?: Pick<MatterConfidenceConfig, 'apiBaseUrl' | 'bsBaseUrl'>): Promise<any> {
  const response = await apiRequest('/auth/me', { config, token });
  return response?.data ?? response;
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

function sanitizeTrace(trace: ApiTrace): ApiTrace {
  return sanitizeForEvidence(removeSecretFields(trace)) as ApiTrace;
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
