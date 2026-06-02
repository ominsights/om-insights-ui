const LEGAL_CLIENT_REQUEST_PREFIX = 'legal-ui';

export function newLegalClientRequestId(): string {
  const randomId = globalThis.crypto?.randomUUID?.();
  if (randomId) {
    return `${LEGAL_CLIENT_REQUEST_PREFIX}:${randomId}`;
  }

  return `${LEGAL_CLIENT_REQUEST_PREFIX}:${Date.now().toString(36)}:${Math.random().toString(36).slice(2, 10)}`;
}
