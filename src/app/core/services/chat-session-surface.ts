export type ChatSessionSurface = 'ask_ai' | 'document_chat';

export interface NormalizedChatSessionSurface {
  surface: ChatSessionSurface;
  documentId: string | null;
}

export function normalizeChatSessionSurface(
  surface: string | undefined | null,
  documentId: string | undefined | null,
): NormalizedChatSessionSurface {
  const trimmedDocumentId = String(documentId || '').trim();
  if (surface === 'document_chat' && trimmedDocumentId) {
    return { surface: 'document_chat', documentId: trimmedDocumentId };
  }
  return { surface: 'ask_ai', documentId: null };
}

export function isMainAskAiSession(
  surface: string | undefined | null,
  documentId: string | undefined | null,
): boolean {
  return normalizeChatSessionSurface(surface, documentId).surface === 'ask_ai';
}
