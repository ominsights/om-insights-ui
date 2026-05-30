import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  emptyComposerSessionState,
  hasComposerIntent,
  sanitizeComposerSessionState,
} from '../../../src/app/features/owner/owner-chat/owner-chat-composer-state';

describe('owner chat composer session state', () => {
  const visibleTool = {
    tool_id: 'tool_visible',
    name: 'Visible tool',
    slug: 'visible_tool',
    available: true,
    selection_visibility: 'visible',
    disabled_by_plan: false,
    requires_document: false,
    side_effect: 'read',
  } as any;

  const documentTool = {
    ...visibleTool,
    tool_id: 'tool_document',
    name: 'Document tool',
    slug: 'document_tool',
    requires_document: true,
  } as any;

  it('keeps record scope authoritative over document and workspace composer context', () => {
    const state = sanitizeComposerSessionState(
      emptyComposerSessionState({
        selectedDocument: { document_id: 'doc_1', filename: 'order.pdf' },
        recordScope: {
          kind: 'matter',
          id: 'matter_1',
          domain: 'legal',
          title: 'Matter A',
          linkedDocumentCount: 1,
          suggestedPrompts: [],
        },
        workspaceSearchSelected: true,
        selectedTools: [{ tool_id: documentTool.tool_id, name: documentTool.name, slug: documentTool.slug }],
      }),
      { tools: [documentTool], knowledgeEntries: [], answerProfiles: ['auto', 'brief'] },
    );

    assert.equal(state.recordScope?.id, 'matter_1');
    assert.equal(state.selectedDocument, null);
    assert.equal(state.workspaceSearchSelected, false);
    assert.equal(state.selectedTools.length, 1);
  });

  it('drops document-required, hidden, disabled, or unavailable tools when scope cannot support them', () => {
    const state = sanitizeComposerSessionState(
      emptyComposerSessionState({
        selectedTools: [
          { tool_id: documentTool.tool_id, name: documentTool.name, slug: documentTool.slug },
          { tool_id: 'tool_hidden', name: 'Hidden', slug: 'hidden_tool' },
          { tool_id: visibleTool.tool_id, name: visibleTool.name, slug: visibleTool.slug },
        ],
      }),
      {
        tools: [
          documentTool,
          { ...visibleTool, tool_id: 'tool_hidden', slug: 'hidden_tool', selection_visibility: 'hidden' },
          visibleTool,
        ],
        knowledgeEntries: [],
        answerProfiles: ['auto'],
      },
    );

    assert.deepEqual(state.selectedTools.map(tool => tool.slug), ['visible_tool']);
  });

  it('filters inactive knowledge entries once the catalog has loaded', () => {
    const state = sanitizeComposerSessionState(
      emptyComposerSessionState({
        selectedKnowledgeEntries: [
          { entry_id: 'kb_active', is_active: true },
          { entry_id: 'kb_inactive', is_active: true },
        ] as any,
      }),
      {
        tools: [],
        knowledgeEntries: [
          { entry_id: 'kb_active', is_active: true },
          { entry_id: 'kb_inactive', is_active: false },
        ] as any,
        answerProfiles: ['auto'],
      },
    );

    assert.deepEqual(state.selectedKnowledgeEntries.map(entry => entry.entry_id), ['kb_active']);
  });

  it('preserves selected knowledge entries that are not on the loaded picker page', () => {
    const state = sanitizeComposerSessionState(
      emptyComposerSessionState({
        selectedKnowledgeEntries: [
          { entry_id: 'kb_active', title: 'Loaded active', is_active: true },
          { entry_id: 'kb_selected_off_page', title: 'Already selected', is_active: true },
          { entry_id: 'kb_active', title: 'Duplicate', is_active: true },
        ] as any,
      }),
      {
        tools: [],
        knowledgeEntries: [
          { entry_id: 'kb_active', title: 'Fresh title', is_active: true },
          { entry_id: 'kb_inactive', title: 'Inactive', is_active: false },
        ] as any,
        answerProfiles: ['auto'],
      },
    );

    assert.deepEqual(
      state.selectedKnowledgeEntries.map(entry => [entry.entry_id, entry.title]),
      [
        ['kb_active', 'Fresh title'],
        ['kb_selected_off_page', 'Already selected'],
      ],
    );
  });

  it('clears stale scope clarification when the query text changes', () => {
    const state = sanitizeComposerSessionState(
      emptyComposerSessionState({
        queryText: 'new question',
        scopeClarification: { query: 'old question', reason: 'document_intent_without_scope' },
      }),
      { tools: [], knowledgeEntries: [], answerProfiles: ['auto'] },
    );

    assert.equal(state.scopeClarification, null);
  });

  it('treats selected non-text context as composer intent', () => {
    assert.equal(hasComposerIntent(emptyComposerSessionState()), false);
    assert.equal(
      hasComposerIntent(emptyComposerSessionState({ selectedTools: [{ tool_id: 't1', name: 'Tool', slug: 'tool' }] })),
      true,
    );
  });
});
