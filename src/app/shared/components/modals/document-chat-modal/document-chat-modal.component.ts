/**
 * Document Chat Modal Component
 * 
 * A premium modal chat interface for chatting with a specific document.
 * Queries are scoped by sending typed selected_context to Business Service.
 * Chat history is persisted by Business Service when /v1/query succeeds.
 * 
 * Design:
 * - Standalone signals-based Angular component
 * - Persistent chat state via Business Service query persistence
 * - Uses QueryService selected_context; BS owns trusted filters
 * - Markdown rendering via `marked` (consistent with owner-chat)
 * - Keyboard: Enter to send, Escape to close
 * - Responsive: modal on desktop, full-screen sheet on mobile
 * - Clear chat button for user flexibility
 */

import {
  Component,
  input,
  output,
  inject,
  signal,
  ElementRef,
  viewChild,
  AfterViewChecked,
  OnInit,
  DestroyRef
} from '@angular/core';

import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs/operators';
import { marked } from 'marked';
import { QueryService } from '@core/services/query.service';
import { SourceRef } from '@core/models/tool.model';
import { AuthService } from '@core/services/auth.service';
import { SessionService, ChatMessage } from '@core/services/session.service';
import { ResponsiveOverlayComponent } from '../responsive-overlay/responsive-overlay.component';

interface DocChatMessage extends ChatMessage {}

@Component({
  selector: 'app-document-chat-modal',
  standalone: true,
  imports: [FormsModule, ResponsiveOverlayComponent],
  templateUrl: './document-chat-modal.component.html',
  styleUrls: ['./document-chat-modal.component.scss']
})
export class DocumentChatModalComponent implements OnInit, AfterViewChecked {
  private readonly messagesContainer = viewChild<ElementRef>('messagesContainer');
  private readonly chatInput = viewChild<ElementRef>('chatInput');

  readonly documentId = input.required<string>();
  readonly documentName = input.required<string>();

  readonly close = output<void>();

  private readonly queryService = inject(QueryService);
  private readonly authService = inject(AuthService);
  private readonly sessionService = inject(SessionService);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly destroyRef = inject(DestroyRef);

  // Markdown cache — capped to prevent unbounded memory growth
  private markdownCache = new Map<string, SafeHtml>();
  private static readonly MAX_CACHE_SIZE = 200;

  // Chat State
  messages = signal<DocChatMessage[]>([]);
  queryText = '';
  isQuerying = signal(false);
  isClearing = signal(false);
  isLoadingHistory = signal(true);
  error = signal<string | null>(null);
  private shouldScrollToBottom = false;

  // Business context
  private businessId = '';

  private sessionId: string | null = null;
  private scopeRevision: number | undefined;
  private readonly clientSessionId = `local_doc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  // Suggested prompts (document-focused)
  suggestedPrompts = [
    { icon: '📋', text: 'Summarize the key points of this document' },
    { icon: '⚠️', text: 'What are the main risks or concerns?' },
    { icon: '📅', text: 'Are there any important dates or deadlines?' },
    { icon: '🔍', text: 'What are the key terms and conditions?' }
  ];

  // Truncated filename for header
  get shortName(): string {
    const name = this.documentName();
    if (name.length <= 40) return name;
    const ext = name.lastIndexOf('.');
    if (ext > 0) {
      const base = name.substring(0, ext);
      const extension = name.substring(ext);
      return base.substring(0, 35) + '...' + extension;
    }
    return name.substring(0, 37) + '...';
  }

  ngOnInit(): void {
    // Use AuthService directly — business_id is already available
    const user = this.authService.currentUser();
    if (user?.business_id) {
      this.businessId = user.business_id;
    }

    // Load existing chat history from backend
    this.loadChatHistory();

    // Focus input on open
    setTimeout(() => this.chatInput()?.nativeElement?.focus(), 300);
  }

  ngAfterViewChecked(): void {
    if (this.shouldScrollToBottom) {
      this.scrollToBottom();
      this.shouldScrollToBottom = false;
    }
  }

  /**
   * Load existing chat history from MongoDB via SessionService.
   * Document chats use normal opaque session ids; document_id is the lookup key.
   */
  private loadChatHistory(): void {
    this.isLoadingHistory.set(true);

    this.sessionService.getDocumentSession(this.documentId()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (session) => {
        if (session && session.messages.length > 0) {
          this.sessionId = session.id;
          this.scopeRevision = session.scopeRevision ?? session.activeContext?.revision ?? this.scopeRevision;
          const restored: DocChatMessage[] = session.messages.map(m => ({
            ...m,
            timestamp: new Date(m.timestamp)
          }));
          this.messages.set(restored);
          this.shouldScrollToBottom = true;
        }
        this.isLoadingHistory.set(false);
      },
      error: () => {
        // No existing session — start fresh (not an error)
        this.isLoadingHistory.set(false);
      }
    });
  }

  onSubmit(): void {
    if (!this.queryText.trim() || this.isQuerying() || this.isClearing()) return;

    const userMessage = this.queryText.trim();
    this.queryText = '';
    this.error.set(null);

    const userMsg: DocChatMessage = {
      id: `msg_${Date.now()}`,
      role: 'user',
      content: userMessage,
      timestamp: new Date()
    };

    const loadingMsg: DocChatMessage = {
      id: `msg_${Date.now()}_loading`,
      role: 'assistant',
      content: '',
      timestamp: new Date(),
      isLoading: true
    };

    this.messages.update(msgs => [...msgs, userMsg, loadingMsg]);
    this.shouldScrollToBottom = true;
    this.isQuerying.set(true);
    this.queryService.executeQuery(this.businessId, userMessage, {
      session_id: this.sessionId || undefined,
      client_session_id: this.sessionId ? undefined : this.clientSessionId,
      selected_context: {
        action: 'replace',
        mode: 'documents',
        documents: { ids: [this.documentId()] },
        origin: 'document_chat',
        ...(this.sessionId && this.scopeRevision !== undefined ? { expected_scope_revision: this.scopeRevision } : {}),
      },
      selected_tools: ['document_search']
    }).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => {
        this.isQuerying.set(false);
      })
    ).subscribe({
      next: (response) => {
        const normalized = this.queryService.normalizeResponse(response, {
          query: userMessage,
          selectedTools: ['document_search']
        });
        this.sessionId = normalized?.sessionId || response.data?.session_id || this.sessionId;
        this.scopeRevision = normalized?.scopeRevision ?? response.data?.scope_revision ?? this.scopeRevision;
        this.messages.update(msgs =>
          msgs.map(m =>
            m.isLoading ? {
              id: `msg_${Date.now()}_response`,
              role: 'assistant' as const,
              content: normalized?.response || response.data?.response || 'I couldn\'t process that request. Please try again.',
              timestamp: new Date(),
              toolUsed: normalized?.toolsUsed?.[0],
              toolsUsed: normalized?.toolsUsed,
              selectedTools: normalized?.selectedTools,
              sources: normalized?.sources,
              tokenUsage: normalized?.tokenUsage,
              responseMode: normalized?.responseMode,
              structuredData: normalized?.structuredData,
              contextStrategy: normalized?.contextStrategy,
              cache: normalized?.cache,
              executionWarnings: normalized?.executionWarnings,
              requestId: normalized?.requestId,
              traceId: normalized?.traceId
            } : m
          )
        );
        this.shouldScrollToBottom = true;

      },
      error: (err) => {
        const normalizedError = this.queryService.normalizeError(err);
        if (this.isTerminalSessionError(normalizedError)) {
          this.sessionId = null;
          this.scopeRevision = undefined;
          this.messages.set([]);
          this.error.set(normalizedError.message);
          return;
        }
        this.sessionId = normalizedError.sessionId || this.sessionId;
        this.scopeRevision = normalizedError.scopeRevision ?? normalizedError.activeContext?.revision ?? this.scopeRevision;
        this.messages.update(msgs => msgs.filter(m => !m.isLoading));
        this.error.set(normalizedError.message);
      }
    });
  }

  /**
   * Clear all chat history for this document.
   * Deletes from MongoDB and resets local state.
   */
  clearChat(): void {
    if (this.isQuerying() || this.isClearing()) return;

    const previousMessages = this.messages();
    const previousSessionId = this.sessionId;
    const previousScopeRevision = this.scopeRevision;
    const sessionIdToDelete = this.sessionId;
    const restoreClearFailure = () => {
      this.messages.set(previousMessages);
      this.sessionId = previousSessionId;
      this.scopeRevision = previousScopeRevision;
      this.error.set('Could not clear this chat. Please try again.');
    };

    this.messages.set([]);
    this.error.set(null);
    this.markdownCache.clear();
    this.sessionId = null;
    this.scopeRevision = undefined;

    // Delete from MongoDB
    if (sessionIdToDelete) {
      this.isClearing.set(true);
      this.sessionService.deleteSession(sessionIdToDelete).pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isClearing.set(false))
      ).subscribe({
        next: (deleted) => {
          if (deleted) {
            return;
          }
          restoreClearFailure();
        },
        error: () => restoreClearFailure()
      });
    }
  }

  onKeydown(event: Event): void {
    const keyEvent = event as KeyboardEvent;
    if (keyEvent.isComposing) {
      return;
    }
    if ((keyEvent.ctrlKey || keyEvent.metaKey) && keyEvent.key === 'Enter') {
      event.preventDefault();
      this.onSubmit();
      return;
    }
    if (keyEvent.key === 'Enter' && !keyEvent.shiftKey) {
      event.preventDefault();
      this.onSubmit();
    }
  }

  useSuggestedPrompt(prompt: string): void {
    if (this.isQuerying() || this.isLoadingHistory() || this.isClearing()) return;
    this.queryText = prompt;
    this.onSubmit();
  }

  parseMarkdown(content: string): SafeHtml {
    if (!content) return '';
    const cached = this.markdownCache.get(content);
    if (cached) return cached;

    // Evict oldest entries when cache is full
    if (this.markdownCache.size >= DocumentChatModalComponent.MAX_CACHE_SIZE) {
      const firstKey = this.markdownCache.keys().next().value;
      if (firstKey !== undefined) this.markdownCache.delete(firstKey);
    }

    const html = marked.parse(content, { async: false, breaks: true }) as string;
    const safe = this.sanitizer.bypassSecurityTrustHtml(html);
    this.markdownCache.set(content, safe);
    return safe;
  }

  formatTime(date: Date): string {
    return new Date(date).toLocaleTimeString('en-US', {
      hour: 'numeric', minute: '2-digit', hour12: true
    });
  }

  getMessageTools(message: DocChatMessage): string[] {
    if (message.toolsUsed?.length) {
      return message.toolsUsed;
    }
    return message.toolUsed ? [message.toolUsed] : [];
  }

  getMessageSources(message: DocChatMessage): SourceRef[] {
    return message.sources || [];
  }

  formatSourceLabel(source: { label?: string; locator?: string | null }): string {
    const label = source.label || 'Source';
    return source.locator ? `${label} • ${source.locator}` : label;
  }

  trackByMessageId(index: number, message: DocChatMessage): string {
    return message.id;
  }

  private isTerminalSessionError(error: { code?: string }): boolean {
    return error.code === 'SESSION_NOT_FOUND' || error.code === 'SESSION_DELETED';
  }

  private scrollToBottom(): void {
    try {
      const container = this.messagesContainer()?.nativeElement;
      if (container) {
        container.scrollTop = container.scrollHeight;
      }
    } catch (err) {}
  }
}
