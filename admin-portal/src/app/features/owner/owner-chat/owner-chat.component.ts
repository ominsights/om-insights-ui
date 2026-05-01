/**
 * Owner Chat Component
 * AI chat interface with tool selection
 * 
 * Features:
 * - Clean chat UI with session management
 * - Tool picker panel
 * - Selected tool chip in input
 * - Pre-fill from dashboard "Try it" buttons
 * - Session sync across devices via backend
 */

import { Component, DestroyRef, inject, signal, computed, OnInit, ElementRef, viewChild, AfterViewChecked, HostListener } from '@angular/core';

import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs/operators';
import { QueryService } from '@core/services/query.service';
import { BusinessService } from '@core/services/business.service';
import { AuthService } from '@core/services/auth.service';
import { ToolService } from '@core/services/tool.service';
import { SessionService, ChatSession, ChatMessage } from '@core/services/session.service';
import { KnowledgeBaseService } from '@core/services/knowledge-base.service';
import { IdentityScopeService } from '@core/services/identity-scope.service';
import { Tool } from '@core/models/tool.model';
import { KBEntry } from '@core/models/knowledge-base.model';
import { getToolIcon } from '@core/utils/tool-icon.util';
import { MarkdownPipe } from '@shared/pipes';
import { DocumentPickerComponent } from '@shared/components/data-display/document-picker/document-picker.component';

interface SelectedTool {
  tool_id: string;
  name: string;
  slug: string;
}

type SelectedTools = SelectedTool[];

@Component({
  selector: 'app-owner-chat',
  standalone: true,
  imports: [FormsModule, RouterLink, MarkdownPipe, DocumentPickerComponent],
  templateUrl: './owner-chat.component.html',
  styleUrls: ['./owner-chat.component.scss']
})
export class OwnerChatComponent implements OnInit, AfterViewChecked {
  private readonly messagesContainer = viewChild<ElementRef>('messagesContainer');
  private readonly queryInput = viewChild<ElementRef>('queryInput');

  private readonly queryService = inject(QueryService);
  private readonly businessService = inject(BusinessService);
  private readonly authService = inject(AuthService);
  private readonly toolService = inject(ToolService);
  private readonly sessionService = inject(SessionService);
  private readonly kbService = inject(KnowledgeBaseService);
  private readonly identityScope = inject(IdentityScopeService);
  private readonly destroyRef = inject(DestroyRef);

  // UI State
  queryText = '';
  showSidebar = signal(true);
  showToolPicker = signal(false);
  isLoadingSessions = this.sessionService.isLoading;
  error = signal<string | null>(null);
  private shouldScrollToBottom = false;

  // Per-session query tracking — allows concurrent queries across sessions
  private readonly queryingSessionIds = signal<Set<string>>(new Set());
  readonly isActiveSessionQuerying = computed(() => {
    const activeId = this.activeSessionId();
    return activeId ? this.queryingSessionIds().has(activeId) : false;
  });

  // Tool State
  tools = this.toolService.tools;
  toolsLoading = this.toolService.isLoading;
  selectedTools = signal<SelectedTools>([]);
  readonly getToolIcon = getToolIcon;
  readonly Math = Math;

  // Document picker state
  readonly selectedDocument = signal<{ document_id: string; filename: string } | null>(null);
  readonly showDocumentPicker = signal(false);

  // Knowledge Base picker state
  readonly kbEntries = signal<KBEntry[]>([]);
  readonly selectedKBEntries = signal<KBEntry[]>([]);
  readonly showKBPicker = signal(false);
  kbLoaded = false;

  // Token budget constants and computed signals
  readonly TOKEN_BUDGET = 2000;

  readonly selectedTokenTotal = computed(() =>
    this.selectedKBEntries().reduce((sum, e) => sum + (e.token_count || 0), 0)
  );

  readonly budgetPercent = computed(() =>
    Math.min(100, Math.round((this.selectedTokenTotal() / this.TOKEN_BUDGET) * 100))
  );

  readonly budgetStatus = computed(() => {
    const pct = this.budgetPercent();
    if (pct > 100) return 'exceeded';
    if (pct > 80) return 'warning';
    return 'normal';
  });

  // Scope-aware grouping
  readonly groupedEntries = computed(() => {
    const entries = this.kbEntries();

    const scopeOrder = ['document_context', 'project', 'domain', 'subdomain', 'business'];
    const scopeLabels: Record<string, string> = {
      document_context: 'This Document',
      project: 'This Project',
      domain: 'This Domain',
      subdomain: 'This Domain',
      business: 'All Queries',
    };

    const groups: { label: string; scope: string; entries: KBEntry[] }[] = [];
    for (const scope of scopeOrder) {
      const scopeEntries = entries.filter(e => e.scope === scope);
      if (scopeEntries.length > 0) {
        groups.push({
          label: scopeLabels[scope] || scope,
          scope,
          entries: scopeEntries,
        });
      }
    }

    return groups;
  });

  // Cached document filenames for context-aware tool selection (loaded once on init)
  private cachedDocFilenames = signal<string[]>([]);

  // Onboarding tooltip — shows when analyzer tool selected, max 3 times
  readonly showDocTip = signal(false);
  private readonly DOC_TIP_KEY = 'om_doc_tip_count';
  private readonly DOC_REQUIRING_SLUGS = ['document_analyzer', 'contract_analyzer', 'risk_analyzer', 'financial_analyzer'];
  private docTipTimer: ReturnType<typeof setTimeout> | null = null;

  // Session State - now from service
  sessions = this.sessionService.sessions;
  activeSessionId = signal<string | null>(null);
  
  // Edit Session State
  editingSessionId = signal<string | null>(null);
  editSessionTitleValue = '';

  // Session summary preview (eye icon)
  summarySessionId = signal<string | null>(null);
  summaryText = signal<string | null>(null);
  summaryLoading = signal(false);
  
  // Business State
  businessId = signal<string>('');

  // Guardrail: block chat if no business registered
  hasBusinessRegistered = computed(() => !!this.authService.currentUser()?.business_id);

  // Computed
  activeSession = computed(() => {
    const id = this.activeSessionId();
    return this.sessions().find(s => s.id === id) || null;
  });

  messages = computed(() => this.activeSession()?.messages || []);

  availableTools = computed(() => this.tools().filter(t => t.available));

  firstName = computed(() => {
    const name = this.authService.currentUser()?.name || 'there';
    return name.split(' ')[0];
  });

  // Suggested prompts
  suggestedPrompts = [
    { icon: '📊', text: 'What insights can you give me about my business?' },
    { icon: '📈', text: 'How can I improve my operations?' },
    { icon: '💡', text: 'What are the key trends I should know about?' },
    { icon: '🔍', text: 'Help me analyze my recent performance' }
  ];

  ngOnInit(): void {
    this.loadBusiness();
    this.loadSessions();
    this.loadTools();
  }

  ngAfterViewChecked(): void {
    if (this.shouldScrollToBottom) {
      this.scrollToBottom();
      this.shouldScrollToBottom = false;
    }
  }

  private loadBusiness(): void {
    const user = this.authService.currentUser();
    if (!user?.business_id) return;

    this.businessService.getMyBusiness().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (business) => {
        if (business?.business_id) {
          this.businessId.set(business.business_id);
          // Load document filenames for context-aware tool selection (fire-and-forget)
          this.businessService.getDocuments(1, 20).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
            next: (res) => this.cachedDocFilenames.set(
              (res.documents || []).map((d: any) => d.filename).filter(Boolean)
            ),
            error: () => {} // Non-critical — tool selection works without it
          });
        }
      }
    });
  }

  private loadTools(): void {
    const user = this.authService.currentUser();
    if (!user?.business_id) return;

    this.toolService.getToolCatalog().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => this.checkForPreSelectedTool(),
      error: (err) => console.error('Failed to load tools:', err)
    });
  }

  /**
   * Check if user came from dashboard with a pre-selected tool
   */
  private checkForPreSelectedTool(): void {
    const stored = sessionStorage.getItem('om_selected_tool');
    if (stored) {
      try {
        const storedTool = JSON.parse(stored) as SelectedTool & { scope_key?: string };
        const currentScopeKey = this.identityScope.capture().key;
        const tool = this.availableTools().find(t =>
          t.tool_id === storedTool.tool_id &&
          t.slug === storedTool.slug &&
          t.available
        );
        if (!tool || storedTool.scope_key !== currentScopeKey) {
          sessionStorage.removeItem('om_selected_tool');
          return;
        }
        this.selectedTools.set([{
          tool_id: tool.tool_id,
          name: tool.name,
          slug: tool.slug
        }]);
        sessionStorage.removeItem('om_selected_tool');
        // Focus input after tool is selected
        setTimeout(() => this.queryInput()?.nativeElement?.focus(), 100);
      } catch (e) {
        sessionStorage.removeItem('om_selected_tool');
      }
    }
  }

  private loadSessions(): void {
    // First sync any local sessions to backend
    this.sessionService.syncLocalToBackend().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => this.loadSessionList(),
      error: () => this.loadSessionList()
    });
  }

  private loadSessionList(): void {
    this.sessionService.loadSessions().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (sessions) => {
        if (sessions.length > 0) {
          this.activeSessionId.set(sessions[0].id);
          this.queryService.setSessionId(sessions[0].id);
          this.hydrateSession(sessions[0].id);
        } else {
          this.activeSessionId.set(null);
          this.queryService.newSession();
        }
      },
      error: () => {
        this.activeSessionId.set(null);
        this.queryService.newSession();
      }
    });
  }

  private hydrateSession(sessionId: string): void {
    this.sessionService.ensureSessionHydrated(sessionId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe();
  }

  /** Save a specific session to backend by ID */
  private saveSession(sessionId: string): void {
    const session = this.sessions().find(s => s.id === sessionId);
    if (session) {
      this.sessionService.saveSession(session).pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
    }
  }

  createNewSession(): void {
    this.sessionService.createSession('New Chat').pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (session) => {
        this.activeSessionId.set(session.id);
        // Sync session ID to QueryService so CE uses the same ID for memory persistence.
        // This ensures the UI session ID and CE session ID are always aligned.
        this.queryService.setSessionId(session.id);
        this.selectedTools.set([]);
        setTimeout(() => this.queryInput()?.nativeElement?.focus(), 100);
      },
      error: () => {
        // Fallback - create locally
        const newSession: ChatSession = {
          id: `session_${Date.now()}`,
          title: 'New Chat',
          messages: [],
          createdAt: new Date(),
          updatedAt: new Date(),
          isHydrated: true
        };
        this.sessionService.updateLocalSession(newSession);
        this.activeSessionId.set(newSession.id);
        this.queryService.setSessionId(newSession.id);
        this.selectedTools.set([]);
        setTimeout(() => this.queryInput()?.nativeElement?.focus(), 100);
      }
    });
  }

  selectSession(sessionId: string): void {
    this.activeSessionId.set(sessionId);
    // Sync session ID to QueryService so CE resumes the correct session memory.
    this.queryService.setSessionId(sessionId);
    this.hydrateSession(sessionId);
    this.error.set(null);
    this.shouldScrollToBottom = true;
  }

  deleteSession(sessionId: string, event: Event): void {
    event.stopPropagation();
    this.sessionService.deleteSession(sessionId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        if (this.activeSessionId() === sessionId) {
          const remaining = this.sessions();
          if (remaining.length > 0) {
            this.activeSessionId.set(remaining[0].id);
            this.queryService.setSessionId(remaining[0].id);
          } else {
            this.activeSessionId.set(null);
            this.queryService.newSession();
          }
        }
      }
    });
  }

  startEditSession(session: ChatSession, event: Event): void {
    event.stopPropagation();
    this.editingSessionId.set(session.id);
    this.editSessionTitleValue = session.title;
  }

  saveEditSession(session: ChatSession, event?: Event): void {
    if (event) event.stopPropagation();
    const newTitle = this.editSessionTitleValue.trim();
    if (newTitle && newTitle !== session.title) {
      const updatedSession = { ...session, title: newTitle };
      this.sessionService.saveSession(updatedSession).pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
    }
    this.editingSessionId.set(null);
  }

  cancelEditSession(event: Event): void {
    event.stopPropagation();
    this.editingSessionId.set(null);
  }

  /**
   * Toggle the AI-generated session summary preview (eye icon).
   * Lazy-loads from CE on first click, toggles off on second click.
   */
  toggleSessionSummary(sessionId: string, event: Event): void {
    event.stopPropagation();

    // Toggle off if already showing this session's summary
    if (this.summarySessionId() === sessionId) {
      this.summarySessionId.set(null);
      this.summaryText.set(null);
      return;
    }

    this.summarySessionId.set(sessionId);
    this.summaryText.set(null);
    this.summaryLoading.set(true);

    this.sessionService.getSessionSummary(sessionId, this.businessId()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (result) => {
        this.summaryLoading.set(false);
        if (result.has_summary && result.summary) {
          this.summaryText.set(result.summary);
        } else {
          this.summaryText.set('No summary available yet. Summaries are generated after 3+ turns.');
        }
      },
      error: () => {
        this.summaryLoading.set(false);
        this.summaryText.set('Could not load summary.');
      }
    });
  }

  // Tool Selection - Toggle (add/remove)
  toggleToolPicker(): void {
    const newState = !this.showToolPicker();
    this.showToolPicker.set(newState);
    if (newState) this.showDocumentPicker.set(false);
  }

  toggleDocumentPicker(): void {
    const newState = !this.showDocumentPicker();
    this.showDocumentPicker.set(newState);
    if (newState) this.showToolPicker.set(false);
    if (newState) this.showKBPicker.set(false);
  }

  closeAllPopovers(): void {
    this.showToolPicker.set(false);
    this.showDocumentPicker.set(false);
    this.showKBPicker.set(false);
  }

  // ── Knowledge Base Picker ──────────────────────────────────

  toggleKBPicker(): void {
    const newState = !this.showKBPicker();
    this.showKBPicker.set(newState);
    if (newState) {
      this.showToolPicker.set(false);
      this.showDocumentPicker.set(false);
      if (!this.kbLoaded) this.loadKBEntries();
    }
  }

  private loadKBEntries(): void {
    this.kbService.listEntries({ page_size: 50, is_active: true }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res) => {
        this.kbEntries.set(res.items || []);
        this.kbLoaded = true;
      },
      error: () => {
        this.kbEntries.set([]);
        this.kbLoaded = true;
      }
    });
  }

  toggleKBEntry(entry: KBEntry): void {
    const current = this.selectedKBEntries();
    const exists = current.some(e => e.entry_id === entry.entry_id);
    if (exists) {
      this.selectedKBEntries.set(current.filter(e => e.entry_id !== entry.entry_id));
    } else {
      this.selectedKBEntries.set([...current, entry]);
    }
  }

  isKBEntrySelected(entry: KBEntry): boolean {
    return this.selectedKBEntries().some(e => e.entry_id === entry.entry_id);
  }

  removeKBEntry(entry: KBEntry): void {
    this.selectedKBEntries.set(this.selectedKBEntries().filter(e => e.entry_id !== entry.entry_id));
  }

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    this.closeAllPopovers();
  }

  onMainAreaClick(): void {
    this.closeAllPopovers();
  }

  selectTool(tool: Tool): void {
    const current = this.selectedTools();
    const exists = current.find(t => t.tool_id === tool.tool_id);
    
    if (exists) {
      this.selectedTools.set(current.filter(t => t.tool_id !== tool.tool_id));
    } else {
      this.selectedTools.set([...current, {
        tool_id: tool.tool_id,
        name: tool.name,
        slug: tool.slug
      }]);
      // Show doc tip when an analyzer tool is selected (if no doc already picked)
      const isAnalyzer = this.DOC_REQUIRING_SLUGS.includes(tool.slug) ||
        tool.name.toLowerCase().includes('analyzer');
      if (isAnalyzer && !this.selectedDocument()) {
        this.maybeShowDocTip();
      }
    }
    this.queryInput()?.nativeElement?.focus();
  }

  isToolSelected(tool: Tool): boolean {
    return this.selectedTools().some(t => t.tool_id === tool.tool_id);
  }

  clearSelectedTools(): void {
    this.selectedTools.set([]);
  }

  removeSelectedTool(toolId: string): void {
    this.selectedTools.update(tools => tools.filter(t => t.tool_id !== toolId));
  }

  onDocumentSelected(doc: { document_id: string; filename: string }): void {
    this.selectedDocument.set(doc);
    this.dismissDocTip();
  }

  onDocumentRemoved(): void {
    this.selectedDocument.set(null);
  }

  /** Show onboarding tooltip for document picker — max 3 times */
  private maybeShowDocTip(): void {
    try {
      const key = this.getDocTipKey();
      const count = parseInt(localStorage.getItem(key) || '0', 10);
      if (count >= 3) return;
      // Show quickly after tool selection
      setTimeout(() => {
        this.showDocTip.set(true);
        localStorage.setItem(key, String(count + 1));
        // Auto-dismiss after 5 seconds
        this.docTipTimer = setTimeout(() => this.showDocTip.set(false), 5000);
      }, 300);
    } catch { /* localStorage unavailable */ }
  }

  dismissDocTip(): void {
    this.showDocTip.set(false);
    if (this.docTipTimer) { clearTimeout(this.docTipTimer); this.docTipTimer = null; }
    // Mark as fully dismissed — won't show again
    try { localStorage.setItem(this.getDocTipKey(), '3'); } catch {}
  }

  onSubmit(): void {
    if (!this.queryText.trim() || this.isActiveSessionQuerying() || !this.hasBusinessRegistered()) return;
    if (!this.businessId()) {
      this.error.set('Your workspace is still loading. Please try again in a moment.');
      return;
    }

    const userMessage = this.queryText.trim();
    const selectedToolNames = this.selectedTools().map(t => t.name);
    this.queryText = '';
    this.error.set(null);

    // Ensure we have an active session before proceeding.
    // If none exists, create one synchronously (local-first) so the query
    // can fire immediately. The backend save happens in the background.
    if (!this.activeSessionId()) {
      const now = new Date();
      const fallbackSession: ChatSession = {
        id: `session_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        title: 'New Chat',
        messages: [],
        createdAt: now,
        updatedAt: now,
        isHydrated: true,
      };
      this.sessionService.updateLocalSession(fallbackSession);
      this.activeSessionId.set(fallbackSession.id);
      this.queryService.setSessionId(fallbackSession.id);
      // Fire-and-forget: persist to backend
      this.sessionService.saveSession(fallbackSession).pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
    }

    // Track this session as querying
    const querySessionId = this.activeSessionId()!;
    this.queryingSessionIds.update(ids => { const next = new Set(ids); next.add(querySessionId); return next; });

    const userMsg: ChatMessage = {
      id: `msg_${Date.now()}`,
      role: 'user',
      content: userMessage,
      timestamp: new Date(),
      toolUsed: selectedToolNames[0],
      toolsUsed: selectedToolNames,
      selectedTools: this.selectedTools().map(t => t.slug)
    };

    const loadingMsg: ChatMessage = {
      id: `msg_${Date.now()}_loading`,
      role: 'assistant',
      content: '',
      timestamp: new Date(),
      isLoading: true
    };

    this.updateActiveSession(session => ({
      ...session,
      messages: [...session.messages, userMsg, loadingMsg],
      title: session.messages.length === 0 ? this.generateTitle(userMessage) : session.title,
      updatedAt: new Date()
    }));

    this.shouldScrollToBottom = true;

    // Build options with active_tools if tools are selected
    const selectedSlugs = this.selectedTools().map(t => t.slug);
    const options: any = {};
    if (selectedSlugs.length > 0) options.tools = selectedSlugs;
    if (this.selectedDocument()) options.document_id = this.selectedDocument()!.document_id;
    if (this.cachedDocFilenames().length > 0) options.document_filenames = this.cachedDocFilenames();
    if (this.selectedKBEntries().length > 0) options.kb_entry_ids = this.selectedKBEntries().map(e => e.entry_id);

    this.queryService.executeQuery(this.businessId(), userMessage, Object.keys(options).length > 0 ? options : undefined)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          this.queryingSessionIds.update(ids => { const next = new Set(ids); next.delete(querySessionId); return next; });
        })
      )
      .subscribe({
      next: (response) => {
        const normalized = this.queryService.normalizeResponse(response, {
          query: userMessage,
          selectedTools: selectedSlugs
        });
        // Update the specific session that initiated this query (not necessarily the active one)
        this.updateSession(querySessionId, session => ({
          ...session,
          messages: session.messages.map(m => 
            m.isLoading ? {
              id: `msg_${Date.now()}_response`,
              role: 'assistant' as const,
              content: normalized?.response || response.data?.response || 'I apologize, but I couldn\'t process that request.',
              timestamp: new Date(),
              toolUsed: normalized?.toolsUsed?.[0],
              toolsUsed: normalized?.toolsUsed,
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
          ),
          updatedAt: new Date()
        }));
        // Save the session that received the response (not the active one)
        this.saveSession(querySessionId);
        if (this.activeSessionId() === querySessionId) {
          this.shouldScrollToBottom = true;
        }
        // Only clear tools/document/KB if user is still on the same session
        if (this.activeSessionId() === querySessionId) {
          this.selectedTools.set([]);
          this.selectedDocument.set(null);
          this.selectedKBEntries.set([]);
        }
      },
      error: (err) => {
        this.updateSession(querySessionId, session => ({
          ...session,
          messages: session.messages.filter(m => !m.isLoading)
        }));
        // Only show error if user is still on the session that errored
        if (this.activeSessionId() === querySessionId) {
          this.error.set(this.queryService.normalizeError(err).message);
        }
      }
    });
  }

  onKeydown(event: Event): void {
    const keyEvent = event as KeyboardEvent;
    if (keyEvent.key === 'Enter' && !keyEvent.shiftKey) {
      event.preventDefault();
      this.onSubmit();
    }
  }

  useSuggestedPrompt(prompt: string): void {
    this.queryText = prompt;
    this.onSubmit();
  }

  private updateActiveSession(updater: (session: ChatSession) => ChatSession): void {
    const activeId = this.activeSessionId();
    if (!activeId) return;
    this.updateSession(activeId, updater);
  }

  /** Update a specific session by ID — works even if it's not the active session */
  private updateSession(sessionId: string, updater: (session: ChatSession) => ChatSession): void {
    const session = this.sessions().find(s => s.id === sessionId);
    if (session) {
      const updated = updater(session);
      this.sessionService.updateLocalSession(updated);
    }
  }

  private getDocTipKey(): string {
    return `${this.DOC_TIP_KEY}:${this.identityScope.storageSuffix()}`;
  }

  private generateTitle(message: string): string {
    const words = message.split(' ').slice(0, 5).join(' ');
    return words.length > 30 ? words.substring(0, 30) + '...' : words;
  }

  private scrollToBottom(): void {
    try {
      const container = this.messagesContainer()?.nativeElement;
      if (container) {
        container.scrollTop = container.scrollHeight;
      }
    } catch (err) {}
  }

  toggleSidebar(): void {
    this.showSidebar.update(v => !v);
  }

  formatTime(date: Date): string {
    return new Date(date).toLocaleTimeString('en-US', { 
      hour: 'numeric', minute: '2-digit', hour12: true 
    });
  }

  getMessageTools(message: ChatMessage): string[] {
    if (message.toolsUsed?.length) {
      return message.toolsUsed;
    }
    return message.toolUsed ? [message.toolUsed] : [];
  }

  getMessageSources(message: ChatMessage) {
    return message.sources || [];
  }

  formatSourceLabel(source: { label?: string; locator?: string | null }): string {
    const label = source.label || 'Source';
    return source.locator ? `${label} • ${source.locator}` : label;
  }

  /**
   * Get the most accurate "last activity" date for a session.
   * Uses the last message timestamp (most reliable), falls back to updatedAt.
   */
  getSessionDate(session: ChatSession): Date {
    if (session.messages.length > 0) {
      return session.messages[session.messages.length - 1].timestamp;
    }
    return session.updatedAt;
  }

  formatDate(date: Date): string {
    const d = new Date(date);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    if (d.toDateString() === today.toDateString()) return 'Today';
    if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }

  trackByMessageId(index: number, message: ChatMessage): string {
    return message.id;
  }

  trackBySessionId(index: number, session: ChatSession): string {
    return session.id;
  }


}
