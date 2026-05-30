export interface SessionIsolationMessage {
  id?: string | null;
  role?: string | null;
  isLoading?: boolean | null;
  isError?: boolean | null;
  idempotencyKey?: string | null;
  retrySnapshot?: unknown;
}

export interface SessionIsolationState {
  id: string;
  messages?: SessionIsolationMessage[] | null;
  updatedAt?: Date | string | null;
}

export function hasInFlightMessage(session: SessionIsolationState | null | undefined): boolean {
  return (session?.messages || []).some(message => message?.isLoading === true);
}

export function hasLocalTransientMessage(session: SessionIsolationState | null | undefined): boolean {
  return (session?.messages || []).some(isLocalTransientMessage);
}

export function shouldPreserveInFlightSession(
  existing: SessionIsolationState,
  incoming: SessionIsolationState,
): boolean {
  const existingMessages = existing.messages || [];
  const incomingMessages = incoming.messages || [];
  return hasInFlightMessage(existing) && incomingMessages.length < existingMessages.length;
}

export function mergeSessionPreservingLocalTransient<T extends SessionIsolationState>(existing: T, incoming: T): T {
  if (!hasLocalTransientMessage(existing)) {
    return incoming;
  }

  const mergedMessages = mergeMessagesPreservingLocalTransient(existing.messages || [], incoming.messages || []);
  return { ...existing, ...incoming, messages: mergedMessages } as T;
}

function isLocalTransientMessage(message: SessionIsolationMessage | null | undefined): boolean {
  return message?.isLoading === true || (message?.isError === true && !!message.retrySnapshot);
}

function mergeMessagesPreservingLocalTransient(
  existingMessages: readonly SessionIsolationMessage[],
  incomingMessages: readonly SessionIsolationMessage[],
): SessionIsolationMessage[] {
  const incomingIds = new Set(incomingMessages.map(message => message.id).filter(Boolean));
  const transientIndexes = new Set<number>();

  existingMessages.forEach((message, index) => {
    if (!isLocalTransientMessage(message)) {
      return;
    }
    if (hasIncomingCompletionFor(message, incomingMessages)) {
      return;
    }
    transientIndexes.add(index);
    const previous = existingMessages[index - 1];
    if (previous?.role === 'user' && !hasIncomingCompletionFor(previous, incomingMessages)) {
      transientIndexes.add(index - 1);
    }
  });

  const localMessages = existingMessages.filter((message, index) =>
    transientIndexes.has(index) && (!message.id || !incomingIds.has(message.id))
  );

  return [...incomingMessages, ...localMessages];
}

function hasIncomingCompletionFor(
  message: SessionIsolationMessage,
  incomingMessages: readonly SessionIsolationMessage[],
): boolean {
  const idempotencyKey = typeof message.idempotencyKey === 'string' ? message.idempotencyKey : '';
  if (!idempotencyKey) {
    return false;
  }
  return incomingMessages.some(incoming =>
    incoming.role === 'assistant'
    && incoming.isLoading !== true
    && incoming.isError !== true
    && incoming.idempotencyKey === idempotencyKey
  );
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
  if (hasIncomingCompletionForAnyLocalTransient(existing.messages || [], incoming.messages || [])) {
    return mergeSessionPreservingLocalTransient(existing, incoming);
  }
  if (updatedAtMs(incoming) > updatedAtMs(existing)) {
    return mergeSessionPreservingLocalTransient(existing, incoming);
  }
  return existing;
}

function hasIncomingCompletionForAnyLocalTransient(
  existingMessages: readonly SessionIsolationMessage[],
  incomingMessages: readonly SessionIsolationMessage[],
): boolean {
  return existingMessages.some(message =>
    isLocalTransientMessage(message) && hasIncomingCompletionFor(message, incomingMessages)
  );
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
    if (!existing) {
      return session;
    }
    if (hasInFlightMessage(existing)) {
      return mergeInFlightSession(existing, session);
    }
    if (hasLocalTransientMessage(existing)) {
      return mergeSessionPreservingLocalTransient(existing, session);
    }
    return session;
  });

  for (const existing of current) {
    if (existing.id === deletedSessionId) {
      continue;
    }
    if (!incomingIds.has(existing.id) && hasLocalTransientMessage(existing)) {
      merged.push(existing);
    }
  }

  return merged;
}
