import { describe, expect, it } from 'vitest';

import {
  isMainAskAiSession,
  normalizeChatSessionSurface,
} from '../../../../src/app/core/services/chat-session-surface';

describe('chat session surface normalization', () => {
  it('keeps document ids only for document modal sessions', () => {
    expect(normalizeChatSessionSurface('document_chat', ' doc_1 ')).toEqual({
      surface: 'document_chat',
      documentId: 'doc_1',
    });
    expect(normalizeChatSessionSurface('ask_ai', 'doc_1')).toEqual({
      surface: 'ask_ai',
      documentId: null,
    });
  });

  it('treats malformed document modal sessions as main Ask AI sessions', () => {
    expect(normalizeChatSessionSurface('document_chat', null)).toEqual({
      surface: 'ask_ai',
      documentId: null,
    });
    expect(isMainAskAiSession('ask_ai', 'doc_1')).toBe(true);
    expect(isMainAskAiSession('document_chat', 'doc_1')).toBe(false);
  });
});
