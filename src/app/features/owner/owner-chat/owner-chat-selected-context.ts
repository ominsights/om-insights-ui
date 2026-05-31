import { RecordScopeDescriptor } from '@core/contracts/record-scope.contract';
import { KBEntry } from '@core/models';
import { AskAiActiveContext, AskAiSelectedContextMutation } from '@core/models/tool.model';
import { ComposerSessionState } from './owner-chat-composer-state';

interface SelectedContextDraftState {
  recordScope: RecordScopeDescriptor | null;
  recordDomain?: string | null;
  selectedDocument: { document_id: string; filename: string } | null;
  workspaceSearchSelected: boolean;
  contextClearRequested: boolean;
  selectedKnowledgeEntries: KBEntry[];
}

export function buildOwnerChatSelectedContextMutation(
  state: SelectedContextDraftState,
  origin: AskAiSelectedContextMutation['origin'] = 'ask_ai_picker',
  expectedScopeRevision?: number,
): AskAiSelectedContextMutation | undefined {
  const knowledgeIds = Array.from(new Set(
    state.selectedKnowledgeEntries
      .map(entry => String(entry.entry_id || '').trim())
      .filter(Boolean),
  ));
  const knowledge = { entry_ids: knowledgeIds };
  const withExpectedRevision = (
    mutation: AskAiSelectedContextMutation,
  ): AskAiSelectedContextMutation => expectedScopeRevision === undefined
    ? mutation
    : { ...mutation, expected_scope_revision: expectedScopeRevision };

  const record = state.recordScope;
  if (record) {
    return withExpectedRevision({
      action: 'replace',
      mode: 'record',
      record: {
        domain: state.recordDomain || record.domain || null,
        kind: record.kind,
        id: record.id,
      },
      knowledge,
      origin,
    });
  }

  const document = state.selectedDocument;
  if (document) {
    return withExpectedRevision({
      action: 'replace',
      mode: 'documents',
      documents: { ids: [document.document_id] },
      knowledge,
      origin,
    });
  }

  if (state.workspaceSearchSelected) {
    return withExpectedRevision({
      action: 'replace',
      mode: 'workspace',
      knowledge,
      origin: origin === 'ask_ai_picker' ? 'workspace_toggle' : origin,
    });
  }

  if (state.contextClearRequested) {
    return withExpectedRevision({
      action: knowledgeIds.length > 0 ? 'replace' : 'clear',
      mode: 'general',
      ...(knowledgeIds.length > 0 ? { knowledge } : {}),
      origin,
    });
  }

  if (knowledgeIds.length > 0) {
    return withExpectedRevision({
      action: 'replace',
      mode: 'general',
      knowledge,
      origin,
    });
  }

  return undefined;
}

export function seedComposerStateFromActiveContext(
  activeContext: AskAiActiveContext | null,
  knownKnowledgeEntries: KBEntry[],
): Partial<ComposerSessionState> {
  if (!activeContext) {
    return {};
  }
  const selectedKnowledgeEntries = knowledgeEntriesFromActiveContext(activeContext, knownKnowledgeEntries);
  if (activeContext.mode === 'record' && activeContext.record) {
    return {
      recordScope: {
        kind: activeContext.record.kind,
        id: activeContext.record.id,
        domain: activeContext.record.domain,
        title: activeContext.record.label || activeContext.record.id,
        linkedDocumentCount: activeContext.record.linked_document_count ?? activeContext.documents?.ids?.length ?? 0,
        suggestedPrompts: [],
      },
      selectedKnowledgeEntries,
      contextClearRequested: false,
    };
  }
  if (activeContext.mode === 'documents' && activeContext.documents?.ids?.length) {
    return {
      selectedDocument: {
        document_id: activeContext.documents.ids[0],
        filename: activeContext.documents.labels?.[0] || activeContext.documents.ids[0],
      },
      selectedKnowledgeEntries,
      contextClearRequested: false,
    };
  }
  if (activeContext.mode === 'workspace') {
    return {
      workspaceSearchSelected: true,
      selectedKnowledgeEntries,
      contextClearRequested: false,
    };
  }
  if (selectedKnowledgeEntries.length > 0) {
    return { selectedKnowledgeEntries, contextClearRequested: false };
  }
  return {};
}

export function shouldResetContextClearRequestAfterSubmit(
  mutation: AskAiSelectedContextMutation | undefined,
): boolean {
  return mutation?.action === 'clear'
    || (mutation?.action === 'replace' && mutation.mode === 'general');
}

function knowledgeEntriesFromActiveContext(activeContext: AskAiActiveContext, knownEntries: KBEntry[]): KBEntry[] {
  const ids = activeContext.knowledge?.entry_ids || [];
  const labels = activeContext.knowledge?.labels || [];
  if (ids.length === 0) {
    return [];
  }
  const known = new Map(knownEntries.map(entry => [entry.entry_id, entry]));
  return ids.map((id, index) => {
    const existing = known.get(id);
    if (existing) {
      return existing;
    }
    const now = new Date().toISOString();
    return {
      entry_id: id,
      business_id: '',
      entry_type: 'guidance',
      title: labels[index] || id,
      description: '',
      scope: 'business',
      content_preview: '',
      content_format: 'text',
      token_count: 0,
      priority: 0,
      is_active: true,
      auto_apply: false,
      applicable_tools: [],
      tags: [],
      version: 1,
      usage_count: 0,
      created_at: now,
      updated_at: now,
      created_by: '',
    };
  });
}
