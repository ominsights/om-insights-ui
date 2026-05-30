import { RecordScopeDescriptor } from '@core/contracts/record-scope.contract';
import { KBEntry } from '@core/models';
import { Tool, ToolSideEffect } from '@core/models/tool.model';

export type AnswerProfile = 'auto' | 'brief' | 'detailed' | 'table';

export interface SelectedTool {
  tool_id: string;
  name: string;
  slug: string;
  sideEffect?: ToolSideEffect;
}

export type SelectedTools = SelectedTool[];

export interface ScopeClarification {
  query: string;
  reason: 'document_intent_without_scope';
}

export interface ComposerSessionState {
  queryText: string;
  selectedDocument: { document_id: string; filename: string } | null;
  recordScope: RecordScopeDescriptor | null;
  workspaceSearchSelected: boolean;
  selectedTools: SelectedTools;
  selectedKnowledgeEntries: KBEntry[];
  contextClearRequested: boolean;
  answerProfile: AnswerProfile;
  scopeClarification: ScopeClarification | null;
}

export interface ComposerStateSanitizeOptions {
  tools: Tool[];
  knowledgeEntries: KBEntry[];
  answerProfiles: AnswerProfile[];
}

export const NO_ACTIVE_SESSION_COMPOSER_KEY = '__ask_ai_no_active_session__';

export function emptyComposerSessionState(overrides: Partial<ComposerSessionState> = {}): ComposerSessionState {
  return {
    queryText: '',
    selectedDocument: null,
    recordScope: null,
    workspaceSearchSelected: false,
    selectedTools: [],
    selectedKnowledgeEntries: [],
    contextClearRequested: false,
    answerProfile: 'auto',
    scopeClarification: null,
    ...overrides,
  };
}

export function sanitizeComposerSessionState(
  state: ComposerSessionState,
  options: ComposerStateSanitizeOptions,
): ComposerSessionState {
  const recordScope = cloneRecordScope(state.recordScope);
  const selectedDocument = recordScope ? null : cloneSelectedDocument(state.selectedDocument);
  const workspaceSearchSelected = !recordScope && !selectedDocument && state.workspaceSearchSelected === true;
  const queryText = state.queryText || '';
  const scopeClarification = sanitizeScopeClarification(state.scopeClarification, queryText);
  const boundaryState = { recordScope, selectedDocument };
  return {
    queryText,
    selectedDocument,
    recordScope,
    workspaceSearchSelected,
    selectedTools: sanitizeSelectedToolsForState(state.selectedTools || [], boundaryState, options.tools),
    selectedKnowledgeEntries: sanitizeKnowledgeEntriesForState(state.selectedKnowledgeEntries || [], options.knowledgeEntries),
    contextClearRequested: state.contextClearRequested === true,
    answerProfile: options.answerProfiles.includes(state.answerProfile) ? state.answerProfile : 'auto',
    scopeClarification,
  };
}

export function hasComposerIntent(state: ComposerSessionState): boolean {
  return !!state.queryText.trim()
    || !!state.selectedDocument
    || !!state.recordScope
    || state.workspaceSearchSelected
    || state.selectedTools.length > 0
    || state.selectedKnowledgeEntries.length > 0
    || state.contextClearRequested
    || state.answerProfile !== 'auto'
    || !!state.scopeClarification;
}

export function cloneSelectedDocument(
  document: { document_id: string; filename: string } | null,
): { document_id: string; filename: string } | null {
  return document ? { ...document } : null;
}

export function cloneRecordScope(record: RecordScopeDescriptor | null): RecordScopeDescriptor | null {
  return record ? { ...record, suggestedPrompts: [...(record.suggestedPrompts || [])] } : null;
}

export function cloneScopeClarification(clarification: ScopeClarification | null): ScopeClarification | null {
  return clarification ? { ...clarification } : null;
}

function sanitizeSelectedToolsForState(
  selectedTools: SelectedTools,
  state: Pick<ComposerSessionState, 'selectedDocument' | 'recordScope'>,
  tools: Tool[],
): SelectedTools {
  if (tools.length === 0) {
    return selectedTools.map(tool => ({ ...tool }));
  }
  return selectedTools.flatMap(selected => {
    const tool = tools.find(item => item.tool_id === selected.tool_id || item.slug === selected.slug);
    if (!tool || !tool.available || tool.selection_visibility === 'hidden' || tool.disabled_by_plan === true) {
      return [];
    }
    if (tool.requires_document === true && !state.selectedDocument && !state.recordScope) {
      return [];
    }
    return [{
      tool_id: tool.tool_id,
      name: tool.name,
      slug: tool.slug,
      sideEffect: tool.side_effect,
    }];
  });
}

export function sanitizeKnowledgeEntriesForState(entries: KBEntry[], knowledgeEntries: KBEntry[]): KBEntry[] {
  const byLoadedId = new Map(knowledgeEntries.map(entry => [entry.entry_id, entry]));
  if (byLoadedId.size === 0) {
    return cloneUniqueKnowledgeEntries(entries);
  }
  return cloneUniqueKnowledgeEntries(entries).flatMap(entry => {
    const loaded = byLoadedId.get(entry.entry_id);
    if (!loaded) {
      return [entry];
    }
    return loaded.is_active ? [{ ...entry, ...loaded }] : [];
  });
}

function cloneUniqueKnowledgeEntries(entries: KBEntry[]): KBEntry[] {
  const seen = new Set<string>();
  return entries.flatMap(entry => {
    const id = String(entry.entry_id || '').trim();
    if (!id || seen.has(id)) {
      return [];
    }
    seen.add(id);
    return [{ ...entry, entry_id: id }];
  });
}

function sanitizeScopeClarification(clarification: ScopeClarification | null, queryText: string): ScopeClarification | null {
  if (!clarification || clarification.query !== queryText.trim()) {
    return null;
  }
  return cloneScopeClarification(clarification);
}
