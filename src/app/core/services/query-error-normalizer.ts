import type { AskAiActiveContext, QueryErrorContext } from '@core/models/tool.model';

export interface NormalizedQueryError {
  code?: string;
  message: string;
  traceId?: string;
  errorContext?: QueryErrorContext;
  sessionId?: string;
  activeContext?: AskAiActiveContext;
  scopeRevision?: number;
}

export function normalizeQueryError(error: any): NormalizedQueryError {
  const payload = error?.error;
  const detail = payload?.detail;
  const nestedError = payload?.error && typeof payload.error === 'object' ? payload.error : null;
  const nestedDetails = nestedError?.details && typeof nestedError.details === 'object' ? nestedError.details : null;
  const payloadDetails = payload?.details && typeof payload.details === 'object' ? payload.details : null;
  const detailDetails = detail?.details && typeof detail.details === 'object' ? detail.details : null;
  const recoveryDetails = nestedDetails || payloadDetails || detailDetails || (detail && typeof detail === 'object' ? detail : null);
  const traceId = payload?.trace_id || detail?.trace_id || nestedError?.trace_id;
  const errorContext = objectField(
    payload?.error_context || detail?.error_context || nestedError?.error_context || recoveryDetails?.error_context,
  ) as QueryErrorContext | undefined;
  const code =
    (typeof nestedError?.code === 'string' ? nestedError.code : null) ||
    (typeof payload?.code === 'string' ? payload.code : null) ||
    (typeof detail?.code === 'string' ? detail.code : null) ||
    null;

  const rawMessage =
    (typeof payload?.error === 'string' ? payload.error : null) ||
    (typeof nestedError?.message === 'string' ? nestedError.message : null) ||
    (typeof payload?.message === 'string' ? payload.message : null) ||
    (typeof detail?.message === 'string' ? detail.message : null) ||
    (typeof error?.message === 'string' ? error.message : null) ||
    null;

  const message = sanitizeQueryErrorMessage(rawMessage);
  const sessionId = stringField(recoveryDetails?.session_id) || stringField(payload?.session_id) || stringField(detail?.session_id);
  const activeContext = objectField(recoveryDetails?.active_context) || objectField(payload?.active_context) || objectField(detail?.active_context);
  const scopeRevision = numberField(recoveryDetails?.scope_revision ?? payload?.scope_revision ?? detail?.scope_revision);

  return {
    ...(code ? { code } : {}),
    message,
    traceId,
    errorContext,
    ...(sessionId ? { sessionId } : {}),
    ...(activeContext ? { activeContext: activeContext as unknown as AskAiActiveContext } : {}),
    ...(scopeRevision !== undefined ? { scopeRevision } : {}),
  };
}

function sanitizeQueryErrorMessage(rawMessage: string | null): string {
  const fallback = 'Something went wrong. Please try again.';
  const message = rawMessage?.replace(/\s+/g, ' ').trim();

  if (!message) {
    return fallback;
  }

  const unsafePattern = /traceback|stack trace|mongodb|mongo|redis|postgres|mysql|sqlalchemy|pymongo|localhost|127\.0\.0\.1|0\.0\.0\.0|internal server|connection string|execute-api|amazonaws|arn:aws|access[_-]?key|secret|\.py\b|\.ts\b|\bat\s+[\w.$<>]+\s*\(/i;

  if (unsafePattern.test(message)) {
    return fallback;
  }

  return message.length > 200 ? `${message.slice(0, 200)}...` : message;
}

function stringField(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function objectField(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : undefined;
}

function numberField(value: unknown): number | undefined {
  const numberValue = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(numberValue) ? numberValue : undefined;
}
