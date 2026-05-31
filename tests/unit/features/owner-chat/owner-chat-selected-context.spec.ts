import { describe, expect, it } from 'vitest';

import {
  buildOwnerChatSelectedContextMutation,
  seedComposerStateFromActiveContext,
  shouldResetContextClearRequestAfterSubmit,
} from '../../../../src/app/features/owner/owner-chat/owner-chat-selected-context';

describe('owner chat selected-context contract', () => {
  it('builds record replacement with trusted record id only and expected revision', () => {
    const mutation = buildOwnerChatSelectedContextMutation({
      recordScope: {
        kind: 'matter',
        id: 'matter_1',
        domain: 'legal',
        title: 'Matter 1',
        linkedDocumentCount: 2,
        suggestedPrompts: [],
      },
      recordDomain: null,
      selectedDocument: { document_id: 'doc_stale', filename: 'stale.pdf' },
      workspaceSearchSelected: true,
      contextClearRequested: false,
      selectedKnowledgeEntries: [
        { entry_id: ' kb_1 ' },
        { entry_id: 'kb_1' },
        { entry_id: '' },
      ] as any,
    }, 'ask_ai_picker', 7);

    expect(mutation).toEqual({
      action: 'replace',
      mode: 'record',
      record: { domain: 'legal', kind: 'matter', id: 'matter_1' },
      knowledge: { entry_ids: ['kb_1'] },
      origin: 'ask_ai_picker',
      expected_scope_revision: 7,
    });
  });

  it('builds selected-document scope from document ids, not filenames', () => {
    const mutation = buildOwnerChatSelectedContextMutation({
      recordScope: null,
      selectedDocument: { document_id: 'doc_1', filename: 'Order.pdf' },
      workspaceSearchSelected: true,
      contextClearRequested: false,
      selectedKnowledgeEntries: [],
    });

    expect(mutation).toEqual({
      action: 'replace',
      mode: 'documents',
      documents: { ids: ['doc_1'] },
      knowledge: { entry_ids: [] },
      origin: 'ask_ai_picker',
    });
    expect((mutation as any).document_filenames).toBeUndefined();
  });

  it('builds workspace, clear, and KB-only mutations deterministically', () => {
    expect(buildOwnerChatSelectedContextMutation({
      recordScope: null,
      selectedDocument: null,
      workspaceSearchSelected: true,
      contextClearRequested: false,
      selectedKnowledgeEntries: [],
    })).toMatchObject({ action: 'replace', mode: 'workspace', origin: 'workspace_toggle' });

    expect(buildOwnerChatSelectedContextMutation({
      recordScope: null,
      selectedDocument: null,
      workspaceSearchSelected: false,
      contextClearRequested: true,
      selectedKnowledgeEntries: [],
    })).toEqual({ action: 'clear', mode: 'general', origin: 'ask_ai_picker' });

    expect(buildOwnerChatSelectedContextMutation({
      recordScope: null,
      selectedDocument: null,
      workspaceSearchSelected: false,
      contextClearRequested: true,
      selectedKnowledgeEntries: [{ entry_id: 'kb_1' }] as any,
    })).toEqual({
      action: 'replace',
      mode: 'general',
      knowledge: { entry_ids: ['kb_1'] },
      origin: 'ask_ai_picker',
    });
  });

  it('resets submitted clear intent for both plain clear and clear-plus-KB replacement', () => {
    expect(shouldResetContextClearRequestAfterSubmit({
      action: 'clear',
      mode: 'general',
      origin: 'ask_ai_picker',
    })).toBe(true);
    expect(shouldResetContextClearRequestAfterSubmit({
      action: 'replace',
      mode: 'general',
      knowledge: { entry_ids: ['kb_1'] },
      origin: 'ask_ai_picker',
    })).toBe(true);
    expect(shouldResetContextClearRequestAfterSubmit({
      action: 'replace',
      mode: 'documents',
      documents: { ids: ['doc_1'] },
      origin: 'ask_ai_picker',
    })).toBe(false);
  });

  it('seeds visible composer state from backend active_context', () => {
    const seededRecord = seedComposerStateFromActiveContext({
      mode: 'record',
      revision: 3,
      record: { kind: 'matter', id: 'matter_1', domain: 'legal', label: 'Matter 1', linked_document_count: 2 },
      knowledge: { entry_ids: ['kb_1'], labels: ['Policy'] },
    }, []);

    expect(seededRecord.recordScope).toMatchObject({
      kind: 'matter',
      id: 'matter_1',
      title: 'Matter 1',
      linkedDocumentCount: 2,
    });
    expect(seededRecord.selectedKnowledgeEntries?.map(entry => entry.entry_id)).toEqual(['kb_1']);

    const seededDocuments = seedComposerStateFromActiveContext({
      mode: 'documents',
      revision: 4,
      documents: { ids: ['doc_1', 'doc_2'], labels: ['Order.pdf', 'Reply.pdf'] },
    }, []);

    expect(seededDocuments.selectedDocument).toEqual({ document_id: 'doc_1', filename: 'Order.pdf' });
  });
});
