/**
 * Ask AI scoped-session helpers.
 *
 * The composer owns visible scope continuity, but Business Service owns trusted
 * scope resolution. These helpers keep the UI's correlation IDs aligned with
 * BS without making session IDs a source of truth.
 */

import type { RecordScopeDescriptor, RecordScopeProvider } from '@core/contracts/record-scope.contract';

export type AskAiActiveScope =
  | { mode: 'general' }
  | { mode: 'record'; record: RecordScopeDescriptor }
  | { mode: 'document'; document: { document_id: string; filename: string } }
  | { mode: 'workspace_search' };

const SCOPED_CHAT_SESSION_PREFIXES = ['doc_chat_', 'matter_chat_', 'project_chat_', 'record_chat_'] as const;

export function isScopedChatSessionId(sessionId: string | null | undefined): boolean {
  return !!sessionId && SCOPED_CHAT_SESSION_PREFIXES.some(prefix => sessionId.startsWith(prefix));
}

export function isHiddenSidebarChatSessionId(sessionId: string | null | undefined): boolean {
  return !!sessionId && (
    sessionId.startsWith('doc_chat_') ||
    sessionId.startsWith('matter_chat_') ||
    sessionId.startsWith('project_chat_')
  );
}

export function scopedRecordChatSessionId(
  record: RecordScopeDescriptor,
  provider: RecordScopeProvider | null,
): string {
  const domain = provider?.domain || record.domain || 'generic';
  return `record_chat_${safeSessionPart(domain)}_${safeSessionPart(record.kind)}_${safeSessionPart(record.id)}`;
}

export function recordScopeRouteQueryParams(
  record: RecordScopeDescriptor,
  provider: RecordScopeProvider,
): Record<string, string | number> {
  return {
    [provider.routeParams.id]: record.id,
    [provider.routeParams.title]: record.title,
    [provider.routeParams.linkedDocumentCount]: record.linkedDocumentCount,
  };
}

function safeSessionPart(value: string | null | undefined): string {
  const normalized = String(value || '').trim();
  const safe = Array.from(normalized)
    .map(char => (/[\p{L}\p{N}_-]/u.test(char) ? char : '_'))
    .join('')
    .slice(0, 120);
  return safe || 'unknown';
}
