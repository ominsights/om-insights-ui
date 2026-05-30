import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  isMainAskAiSession,
  normalizeChatSessionSurface,
} from '../../../src/app/core/services/chat-session-surface';

describe('chat session surface normalization', () => {
  it('keeps document ids only for document modal sessions', () => {
    assert.deepEqual(normalizeChatSessionSurface('document_chat', ' doc_1 '), {
      surface: 'document_chat',
      documentId: 'doc_1',
    });
    assert.deepEqual(normalizeChatSessionSurface('ask_ai', 'doc_1'), {
      surface: 'ask_ai',
      documentId: null,
    });
  });

  it('treats malformed document modal sessions as main Ask AI sessions', () => {
    assert.deepEqual(normalizeChatSessionSurface('document_chat', null), {
      surface: 'ask_ai',
      documentId: null,
    });
    assert.equal(isMainAskAiSession('ask_ai', 'doc_1'), true);
    assert.equal(isMainAskAiSession('document_chat', 'doc_1'), false);
  });
});
