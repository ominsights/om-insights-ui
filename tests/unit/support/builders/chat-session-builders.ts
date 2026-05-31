import { ChatSession } from '../../../../src/app/core/services/session.service';

export function chatSession(overrides: Partial<ChatSession> = {}): ChatSession {
  const now = new Date('2026-05-30T10:00:00Z');
  return {
    id: 'session_1',
    title: 'Session 1',
    messages: [],
    createdAt: now,
    updatedAt: now,
    surface: 'ask_ai',
    documentId: null,
    isHydrated: true,
    ...overrides,
  };
}

export function backendSession(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: 'session_1',
    title: 'Session 1',
    created_at: '2026-05-30T10:00:00',
    updated_at: '2026-05-30T10:01:00',
    surface: 'ask_ai',
    messages: [],
    ...overrides,
  };
}
