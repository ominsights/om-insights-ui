import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  mergeExternalSessionSnapshot,
  shouldPreserveInFlightSession,
} from '../../../src/app/core/services/chat-session-isolation';

describe('chat session isolation helpers', () => {
  it('preserves the current tab in-flight session over stale cross-tab storage', () => {
    const current = [{
      id: 'session_a',
      title: 'Current title',
      updatedAt: new Date('2026-05-30T10:00:00Z'),
      messages: [
        { isLoading: false },
        { isLoading: true },
      ],
      localOnly: true,
    }];
    const incoming = [{
      id: 'session_a',
      title: 'Older title',
      updatedAt: new Date('2026-05-30T09:59:00Z'),
      messages: [{ isLoading: false }],
      stale: true,
    }];

    assert.equal(shouldPreserveInFlightSession(current[0], incoming[0]), true);
    assert.deepEqual(mergeExternalSessionSnapshot(current, incoming), current);
  });

  it('merges newer cross-tab metadata while preserving in-flight messages', () => {
    const current = [{
      id: 'session_a',
      title: 'Old title',
      updatedAt: new Date('2026-05-30T10:00:00Z'),
      messages: [{ isLoading: false }, { isLoading: true }],
    }];
    const incoming = [{
      id: 'session_a',
      title: 'Renamed in another tab',
      updatedAt: new Date('2026-05-30T10:01:00Z'),
      messages: [{ isLoading: false }],
    }];

    assert.deepEqual(mergeExternalSessionSnapshot(current, incoming), [{
      ...incoming[0],
      messages: current[0].messages,
    }]);
  });

  it('keeps an in-flight session when another tab snapshot does not contain it', () => {
    const current = [{
      id: 'session_inflight',
      messages: [{ isLoading: true }],
    }];
    const incoming = [{
      id: 'session_other',
      messages: [],
    }];

    assert.deepEqual(mergeExternalSessionSnapshot(current, incoming), [
      incoming[0],
      current[0],
    ]);
  });

  it('does not preserve an in-flight session after an explicit delete event', () => {
    const current = [{
      id: 'session_deleted',
      messages: [{ isLoading: true }],
    }];

    assert.deepEqual(mergeExternalSessionSnapshot(current, [], 'session_deleted'), []);
  });

  it('accepts external updates when the current session has no in-flight answer', () => {
    const current = [{
      id: 'session_a',
      messages: [{ isLoading: false }],
      old: true,
    }];
    const incoming = [{
      id: 'session_a',
      messages: [{ isLoading: false }, { isLoading: false }],
      fresh: true,
    }];

    assert.deepEqual(mergeExternalSessionSnapshot(current, incoming), incoming);
  });
});
