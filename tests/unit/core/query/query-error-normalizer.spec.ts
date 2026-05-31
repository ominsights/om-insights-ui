import { describe, expect, it } from 'vitest';

import { normalizeQueryError } from '../../../../src/app/core/services/query-error-normalizer';

describe('query error normalization', () => {
  it('preserves session scope recovery details from the Business Service envelope', () => {
    const normalized = normalizeQueryError({
      error: {
        success: false,
        message: 'This chat context changed in another tab. Review the active context and try again.',
        error: {
          code: 'SESSION_SCOPE_CHANGED',
          message: 'This chat context changed in another tab. Review the active context and try again.',
          details: {
            session_id: 'session_123',
            scope_revision: 4,
            active_context: {
              mode: 'documents',
              revision: 4,
              documents: { ids: ['doc_1'], labels: ['Order.pdf'] },
              knowledge: { entry_ids: [], labels: [] },
            },
          },
        },
      },
    });

    expect(normalized.code).toBe('SESSION_SCOPE_CHANGED');
    expect(normalized.sessionId).toBe('session_123');
    expect(normalized.scopeRevision).toBe(4);
    expect(normalized.activeContext?.mode).toBe('documents');
    expect(normalized.activeContext?.documents?.ids).toEqual(['doc_1']);
  });

  it('sanitizes unsafe upstream messages while keeping safe recovery fields', () => {
    const normalized = normalizeQueryError({
      error: {
        error: {
          code: 'CE_ERROR',
          message: 'Traceback in /Users/dev/app.py with mongodb://secret',
          details: {
            session_id: 'session_456',
            scope_revision: 0,
            active_context: { mode: 'general', revision: 0 },
          },
        },
      },
    });

    expect(normalized.message).toBe('Something went wrong. Please try again.');
    expect(normalized.code).toBe('CE_ERROR');
    expect(normalized.sessionId).toBe('session_456');
    expect(normalized.scopeRevision).toBe(0);
  });

  it('keeps terminal session deletion details from FastAPI detail payloads', () => {
    const normalized = normalizeQueryError({
      error: {
        detail: {
          code: 'SESSION_DELETED',
          message: 'This chat was deleted before the answer finished. The answer was discarded.',
          session_id: 'session_deleted',
          scope_revision: 2,
          active_context: { mode: 'documents', revision: 2 },
        },
      },
    });

    expect(normalized.code).toBe('SESSION_DELETED');
    expect(normalized.message).toBe('This chat was deleted before the answer finished. The answer was discarded.');
    expect(normalized.sessionId).toBe('session_deleted');
    expect(normalized.scopeRevision).toBe(2);
    expect(normalized.activeContext?.mode).toBe('documents');
  });
});
