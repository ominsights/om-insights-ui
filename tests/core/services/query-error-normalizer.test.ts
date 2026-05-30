import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { normalizeQueryError } from '../../../src/app/core/services/query-error-normalizer';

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

    assert.equal(normalized.code, 'SESSION_SCOPE_CHANGED');
    assert.equal(normalized.sessionId, 'session_123');
    assert.equal(normalized.scopeRevision, 4);
    assert.equal(normalized.activeContext?.mode, 'documents');
    assert.deepEqual(normalized.activeContext?.documents?.ids, ['doc_1']);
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

    assert.equal(normalized.message, 'Something went wrong. Please try again.');
    assert.equal(normalized.code, 'CE_ERROR');
    assert.equal(normalized.sessionId, 'session_456');
    assert.equal(normalized.scopeRevision, 0);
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

    assert.equal(normalized.code, 'SESSION_DELETED');
    assert.equal(normalized.message, 'This chat was deleted before the answer finished. The answer was discarded.');
    assert.equal(normalized.sessionId, 'session_deleted');
    assert.equal(normalized.scopeRevision, 2);
    assert.equal(normalized.activeContext?.mode, 'documents');
  });
});
