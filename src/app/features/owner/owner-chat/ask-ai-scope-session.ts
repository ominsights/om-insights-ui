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
  | { mode: 'workspace' };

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
