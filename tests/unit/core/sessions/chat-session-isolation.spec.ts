import { describe, expect, it } from 'vitest';

import {
  mergeExternalSessionSnapshot,
  mergeSessionPreservingLocalTransient,
  shouldPreserveInFlightSession,
} from '../../../../src/app/core/services/chat-session-isolation';

describe('chat session isolation helpers', () => {
  it('preserves the current tab in-flight session over stale cross-tab storage', () => {
    const current: any[] = [{
      id: 'session_a',
      title: 'Current title',
      updatedAt: new Date('2026-05-30T10:00:00Z'),
      messages: [
        { isLoading: false },
        { isLoading: true },
      ],
      localOnly: true,
    }];
    const incoming: any[] = [{
      id: 'session_a',
      title: 'Older title',
      updatedAt: new Date('2026-05-30T09:59:00Z'),
      messages: [{ isLoading: false }],
      stale: true,
    }];

    expect(shouldPreserveInFlightSession(current[0], incoming[0])).toBe(true);
    expect(mergeExternalSessionSnapshot(current, incoming)).toEqual(current);
  });

  it('merges newer cross-tab metadata while preserving in-flight messages', () => {
    const current: any[] = [{
      id: 'session_a',
      title: 'Old title',
      updatedAt: new Date('2026-05-30T10:00:00Z'),
      messages: [{ isLoading: false }, { isLoading: true }],
    }];
    const incoming: any[] = [{
      id: 'session_a',
      title: 'Renamed in another tab',
      updatedAt: new Date('2026-05-30T10:01:00Z'),
      messages: [{ isLoading: false }],
    }];

    expect(mergeExternalSessionSnapshot(current, incoming)).toEqual([{
      ...incoming[0],
      messages: current[0].messages,
    }]);
  });

  it('keeps an in-flight session when another tab snapshot does not contain it', () => {
    const current: any[] = [{
      id: 'session_inflight',
      messages: [{ isLoading: true }],
    }];
    const incoming: any[] = [{
      id: 'session_other',
      messages: [],
    }];

    expect(mergeExternalSessionSnapshot(current, incoming)).toEqual([
      incoming[0],
      current[0],
    ]);
  });

  it('does not preserve an in-flight session after an explicit delete event', () => {
    const current: any[] = [{
      id: 'session_deleted',
      messages: [{ isLoading: true }],
    }];

    expect(mergeExternalSessionSnapshot(current, [], 'session_deleted')).toEqual([]);
  });

  it('accepts external updates when the current session has no in-flight answer', () => {
    const current = [{
      id: 'session_a',
      messages: [{ isLoading: false }],
      old: true,
    }];
    const incoming: any[] = [{
      id: 'session_a',
      messages: [{ isLoading: false }, { isLoading: false }],
      fresh: true,
    }];

    expect(mergeExternalSessionSnapshot(current, incoming)).toEqual(incoming);
  });

  it('merges persisted messages while preserving a local retryable busy error', () => {
    const current: any[] = [{
      id: 'session_busy',
      updatedAt: new Date('2026-05-30T10:00:00Z'),
      messages: [
        { id: 'local_user', role: 'user', content: 'second question' },
        { id: 'local_error', role: 'assistant', isError: true, retrySnapshot: { sessionId: 'session_busy' } },
      ],
    }];
    const incoming: any[] = [{
      id: 'session_busy',
      updatedAt: new Date('2026-05-30T10:01:00Z'),
      messages: [
        { id: 'remote_user', role: 'user', content: 'first question' },
        { id: 'remote_answer', role: 'assistant', content: 'first answer' },
      ],
    }];

    expect(mergeExternalSessionSnapshot(current, incoming)).toEqual([{
      ...incoming[0],
      messages: [
        ...incoming[0].messages,
        ...current[0].messages,
      ],
    }]);
  });

  it('can merge a direct backend session update without dropping local transient messages', () => {
    const current = {
      id: 'session_busy',
      title: 'Current',
      messages: [
        { id: 'local_user', role: 'user', content: 'second question' },
        { id: 'local_error', role: 'assistant', isError: true, retrySnapshot: { sessionId: 'session_busy' } },
      ],
    };
    const incoming = {
      id: 'session_busy',
      title: 'Updated',
      messages: [{ id: 'remote_answer', role: 'assistant', content: 'first answer' }],
    };

    expect(mergeSessionPreservingLocalTransient(current, incoming)).toEqual({
      ...incoming,
      messages: [
        ...incoming.messages,
        ...current.messages,
      ],
    });
  });

  it('drops stale local loading messages when incoming has the matching completed answer', () => {
    const current = [{
      id: 'session_busy',
      messages: [
        { id: 'slow_user', role: 'user', content: 'slow query', idempotencyKey: 'idem_slow' },
        { id: 'slow_loading', role: 'assistant', isLoading: true, idempotencyKey: 'idem_slow' },
        { id: 'busy_user', role: 'user', content: 'second question', idempotencyKey: 'idem_busy' },
        { id: 'busy_error', role: 'assistant', isError: true, retrySnapshot: { sessionId: 'session_busy' }, idempotencyKey: 'idem_busy' },
      ],
    }];
    const incoming = [{
      id: 'session_busy',
      messages: [
        { id: 'slow_user', role: 'user', content: 'slow query', idempotencyKey: 'idem_slow' },
        { id: 'slow_answer', role: 'assistant', content: 'slow answer', idempotencyKey: 'idem_slow' },
      ],
    }];

    expect(mergeExternalSessionSnapshot(current, incoming)).toEqual([{
      ...incoming[0],
      messages: [
        ...incoming[0].messages,
        current[0].messages[2],
        current[0].messages[3],
      ],
    }]);
  });
});
