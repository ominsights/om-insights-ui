export interface SessionIsolationMessage {
  isLoading?: boolean | null;
}

export interface SessionIsolationState {
  id: string;
  messages?: SessionIsolationMessage[] | null;
  updatedAt?: Date | string | null;
}

export function hasInFlightMessage(session: SessionIsolationState | null | undefined): boolean {
  return (session?.messages || []).some(message => message?.isLoading === true);
}

export function shouldPreserveInFlightSession(
  existing: SessionIsolationState,
  incoming: SessionIsolationState,
): boolean {
  const existingMessages = existing.messages || [];
  const incomingMessages = incoming.messages || [];
  return hasInFlightMessage(existing) && incomingMessages.length < existingMessages.length;
}

function updatedAtMs(session: SessionIsolationState): number {
  const value = session.updatedAt;
  if (!value) {
    return 0;
  }
  const parsed = value instanceof Date ? value.getTime() : new Date(value).getTime();
  return Number.isFinite(parsed) ? parsed : 0;
}

function mergeInFlightSession<T extends SessionIsolationState>(existing: T, incoming: T): T {
  if (updatedAtMs(incoming) > updatedAtMs(existing)) {
    return { ...existing, ...incoming, messages: existing.messages } as T;
  }
  return existing;
}

export function mergeExternalSessionSnapshot<T extends SessionIsolationState>(
  current: readonly T[],
  incoming: readonly T[],
  deletedSessionId?: string,
): T[] {
  const currentById = new Map(current
    .filter(session => session.id !== deletedSessionId)
    .map(session => [session.id, session]));
  const incomingIds = new Set<string>();
  const merged = incoming.filter(session => session.id !== deletedSessionId).map(session => {
    incomingIds.add(session.id);
    const existing = currentById.get(session.id);
    return existing && hasInFlightMessage(existing) ? mergeInFlightSession(existing, session) : session;
  });

  for (const existing of current) {
    if (existing.id === deletedSessionId) {
      continue;
    }
    if (!incomingIds.has(existing.id) && hasInFlightMessage(existing)) {
      merged.push(existing);
    }
  }

  return merged;
}
