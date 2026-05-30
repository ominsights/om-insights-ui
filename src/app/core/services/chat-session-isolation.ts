export interface SessionIsolationMessage {
  isLoading?: boolean | null;
}

export interface SessionIsolationState {
  id: string;
  messages?: SessionIsolationMessage[] | null;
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

export function mergeExternalSessionSnapshot<T extends SessionIsolationState>(
  current: readonly T[],
  incoming: readonly T[],
): T[] {
  const currentById = new Map(current.map(session => [session.id, session]));
  const incomingIds = new Set<string>();
  const merged = incoming.map(session => {
    incomingIds.add(session.id);
    const existing = currentById.get(session.id);
    return existing && hasInFlightMessage(existing) ? existing : session;
  });

  for (const existing of current) {
    if (!incomingIds.has(existing.id) && hasInFlightMessage(existing)) {
      merged.push(existing);
    }
  }

  return merged;
}
