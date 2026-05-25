/**
 * Owner Chat Component
 * Ask AI Shell page for workspace, document, tool, and vertical record-scoped Q&A.
 * Calls QueryService for Business Service /query, SessionService for chat history,
 * ToolService for selectable tools, BusinessService for workspace context, and
 * RecordScopeApiService with vertical manifest providers for record pickers.
 * 
 * Features:
 * - Clean chat UI with session management
 * - Tool, document, and record picker panels
 * - Selected tool chip in input
 * - Pre-fill from dashboard "Try it" buttons
 * - Session sync across devices via backend
 */

import { Component, DestroyRef, inject, signal, computed, OnInit, ElementRef, viewChild, AfterViewChecked, HostListener, ChangeDetectionStrategy } from '@angular/core';

import { FormsModule } from '@angular/forms';
import { ActivatedRoute, ParamMap, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { forkJoin, of } from 'rxjs';
import { catchError, finalize, map } from 'rxjs/operators';
import { QueryOptions, QueryService } from '@core/services/query.service';
import { BusinessService } from '@core/services/business.service';
import { AuthService } from '@core/services/auth.service';
import { ToolService } from '@core/services/tool.service';
import { SessionService, ChatSession, ChatMessage, QueryRetrySnapshot } from '@core/services/session.service';
import { IdentityScopeService } from '@core/services/identity-scope.service';
import { RecordScopeApiService } from '@core/services/record-scope-api.service';
import { RecordScopeDescriptor } from '@core/contracts/record-scope.contract';
import { Tool, ToolSideEffect } from '@core/models/tool.model';
import { getToolIcon } from '@core/utils/tool-icon.util';
import { MarkdownPipe } from '@shared/pipes';
import { DocumentPickerComponent } from '@shared/components/data-display/document-picker/document-picker.component';
import { ResponsiveOverlayComponent } from '@shared/components/modals/responsive-overlay/responsive-overlay.component';
import { ConfirmDialogComponent } from '@shared/components/modals';
import { recordScopeProviderForDomain, recordScopeProviderForKind } from '../../../verticals/vertical-manifest';

interface SelectedTool {
  tool_id: string;
  name: string;
  slug: string;
  sideEffect?: ToolSideEffect;
}

type SelectedTools = SelectedTool[];
type RecordScopeLoadResult = { records: RecordScopeDescriptor[]; failed: boolean };

@Component({
  selector: 'app-owner-chat',
  standalone: true,
  imports: [FormsModule, RouterLink, MarkdownPipe, DocumentPickerComponent, ResponsiveOverlayComponent, ConfirmDialogComponent],
  templateUrl: './owner-chat.component.html',
  styleUrls: ['./owner-chat.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class OwnerChatComponent implements OnInit, AfterViewChecked {
  private readonly messagesContainer = viewChild<ElementRef>('messagesContainer');
  private readonly queryInput = viewChild<ElementRef>('queryInput');
  private askAiFmpMarked = false;

  private readonly queryService = inject(QueryService);
  private readonly route = inject(ActivatedRoute);
  private readonly businessService = inject(BusinessService);
  private readonly authService = inject(AuthService);
  private readonly toolService = inject(ToolService);
  private readonly sessionService = inject(SessionService);
  private readonly identityScope = inject(IdentityScopeService);
  private readonly recordScopeApi = inject(RecordScopeApiService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  // UI State
  queryText = '';
  showSidebar = signal(true);
  showToolPicker = signal(false);
  isLoadingSessions = this.sessionService.isLoading;
  error = signal<string | null>(null);
  private shouldScrollToBottom = false;
  readonly recordScope = signal<RecordScopeDescriptor | null>(null);
  readonly workspaceSearchSelected = signal(false);
  readonly recordScopeProvider = computed(() => recordScopeProviderForDomain(this.businessService.currentBusiness()?.domain));
  readonly recordScopeProviders = computed(() => {
    const providers = [
      recordScopeProviderForKind('project'),
      this.recordScopeProvider(),
    ].filter((provider): provider is NonNullable<typeof provider> => !!provider);
    const seen = new Set<string>();
    return providers.filter(provider => {
      const key = `${provider.domain}:${provider.kind}`.toLowerCase();
      if (seen.has(key)) {
        return false;
      }
      seen.add(key);
      return true;
    });
  });
  readonly hasRecordScopeProviders = computed(() => this.recordScopeProviders().length > 0);
  readonly isProviderRecordScoped = computed(() => !!this.recordScope());
  readonly isRecordScoped = computed(() => this.isProviderRecordScoped());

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
  readonly showRetryConfirm = signal(false);
  readonly pendingRetryMessage = signal<ChatMessage | null>(null);

  // Record picker state
  readonly records = signal<RecordScopeDescriptor[]>([]);
  readonly showScopePicker = signal(false);
  readonly recordSearchText = signal('');
  readonly isLoadingRecords = signal(false);
  readonly recordLoadError = signal<string | null>(null);
  private recordsLoaded = false;
  private recordSearchTimer: ReturnType<typeof setTimeout> | null = null;
  private recordSearchRequestId = 0;

  // Cached document filenames for context-aware tool selection (loaded once on init)
  private cachedDocFilenames = signal<string[]>([]);

  // Onboarding tooltip — shows when analyzer tool selected, max 3 times
  readonly showDocTip = signal(false);
  private readonly DOC_TIP_KEY = 'om_doc_tip_count';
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

  // Copy message state
  copiedMessageId = signal<string | null>(null);
  private copyResetTimer: ReturnType<typeof setTimeout> | null = null;

  // Summary markdown detection
  readonly isSummaryMarkdown = computed(() => {
    const text = this.summaryText();
    if (!text) return false;
    return text.includes('##') || text.includes('**') || text.includes('- ');
  });

  // Summary copy state
  summaryCopied = signal(false);
  private summaryCopyTimer: ReturnType<typeof setTimeout> | null = null;
  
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

  availableTools = computed(() => this.tools().filter(t =>
    t.available && t.selection_visibility !== 'hidden' && t.disabled_by_plan !== true
  ));

  firstName = computed(() => {
    const name = this.authService.currentUser()?.name || 'there';
    return name.split(' ')[0];
  });

  // Suggested prompts: context-aware based on uploaded documents.
  readonly suggestedPrompts = computed(() => {
    const recordScope = this.recordScope();
    if (recordScope) {
      return recordScope.suggestedPrompts;
    }
    const docs = this.cachedDocFilenames();
    if (docs.length > 0) {
      const firstDoc = docs[0].length > 30 ? docs[0].substring(0, 30) + '...' : docs[0];
      return [
        { icon: '🔍', text: `Review and summarize ${firstDoc}` },
        { icon: '📊', text: 'What are the key findings across my documents?' },
        { icon: '!', text: 'Identify risks or issues in my uploaded files' },
        { icon: '📝', text: 'Draft a summary based on my documents' },
      ];
    }
    return [
      { icon: '📊', text: 'What insights can you give me about my business?' },
      { icon: '📈', text: 'How can I improve my operations?' },
      { icon: '💡', text: 'What are the key trends I should know about?' },
      { icon: '🔍', text: 'Help me analyze my recent performance' },
    ];
  });

  ngOnInit(): void {
    this.markPerf('ask_ai.fmp.start');
    this.initRecordScopeFromRoute();
    if (typeof window !== 'undefined' && window.matchMedia('(max-width: 1023px)').matches) {
      this.showSidebar.set(false);
    }
    this.destroyRef.onDestroy(() => {
      if (this.copyResetTimer) clearTimeout(this.copyResetTimer);
      if (this.summaryCopyTimer) clearTimeout(this.summaryCopyTimer);
      if (this.docTipTimer) clearTimeout(this.docTipTimer);
      if (this.recordSearchTimer) clearTimeout(this.recordSearchTimer);
    });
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

  private initRecordScopeFromRoute(): void {
    this.applyRecordScopeFromParams(this.route.snapshot.queryParamMap);

    let skippedInitialEmission = false;
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(params => {
      if (!skippedInitialEmission) {
        skippedInitialEmission = true;
        return;
      }
      this.applyRecordScopeFromParams(params);
    });
  }

  private applyRecordScopeFromParams(params: ParamMap): boolean {
    const provider = this.recordScopeProvider();
    const projectProvider = recordScopeProviderForKind('project');
    const projectId = (params.get('project_id') || '').trim();
    const previousScopeKey = this.recordScopeKey();
    const providerScope = provider?.descriptorFromRouteParam(name => params.get(name)) || null;
    if (providerScope) {
      this.recordScope.set(providerScope);
      this.selectedDocument.set(null);
      this.workspaceSearchSelected.set(false);
      return previousScopeKey !== this.recordScopeKey();
    }
    if (projectId) {
      this.recordScope.set(projectProvider?.descriptorFromRouteParam(name => params.get(name)) || {
        domain: 'workspace',
        kind: 'project',
        id: projectId,
        title: (params.get('project_title') || 'this project').trim() || 'this project',
        linkedDocumentCount: Number(params.get('project_documents') || 0) || 0,
        suggestedPrompts: [],
      });
      this.selectedDocument.set(null);
      this.workspaceSearchSelected.set(false);
      return previousScopeKey !== this.recordScopeKey();
    }
    if (!previousScopeKey) {
      return false;
    }
    this.recordScope.set(null);
    this.showSidebar.set(true);
    return true;
  }

  private clearGenericScopeSelections(): void {
    this.selectedTools.set([]);
    this.selectedDocument.set(null);
    this.workspaceSearchSelected.set(false);
  }

  private clearRecordSelection(): void {
    this.recordScope.set(null);
    const params = this.route.snapshot.queryParamMap;
    const provider = this.recordScopeProvider();
    const hasProviderScopeParam = provider ? params.has(provider.routeParams.id) : false;
    if (hasProviderScopeParam || params.has('project_id')) {
      void this.router.navigate(['/my/chat'], { replaceUrl: true });
    }
  }

  private clearComposerSelections(): void {
    this.clearGenericScopeSelections();
    this.clearRecordSelection();
  }

  private recordScopeKey(): string | null {
    const record = this.recordScope();
    if (record) {
      return `${record.kind}:${record.id}`;
    }
    return null;
  }

  activeScopeTitle(): string {
    return 'Ask AI';
  }

  activeScopeSubtitle(): string {
    return `Documents, tools, and ${this.recordPluralLabel()}`;
  }

  activePlaceholder(): string {
    return 'Ask anything, or choose a document/tool/record...';
  }

  recordSingularLabel(): string {
    const providers = this.recordScopeProviders();
    return providers.length === 1 ? providers[0].singularLabel : 'record';
  }

  recordSingularTitleLabel(): string {
    const label = this.recordSingularLabel();
    return label.charAt(0).toUpperCase() + label.slice(1);
  }

  recordPluralLabel(): string {
    const providers = this.recordScopeProviders();
    return providers.length === 1 ? providers[0].pluralLabel : 'records';
  }

  recordPickerTitle(): string {
    const providers = this.recordScopeProviders();
    return providers.length === 1 ? providers[0].pickerTitle : 'Select record';
  }

  recordSearchPlaceholder(): string {
    const providers = this.recordScopeProviders();
    return providers.length === 1 ? providers[0].searchPlaceholder : 'Search records';
  }

  recordEmptySearchLabel(): string {
    const providers = this.recordScopeProviders();
    return providers.length === 1 ? providers[0].emptySearchLabel : 'No records found.';
  }

  activeScopeChip(): string {
    const record = this.recordScope();
    if (record) {
      return record.title;
    }
    if (this.workspaceSearchSelected()) {
      return 'Workspace documents';
    }
    return 'General chat';
  }

  activeScopeCoverageLabel(): string {
    const record = this.recordScope();
    if (record) {
      return this.providerForRecord(record)?.coverageLabel(record)
        || `${record.linkedDocumentCount} linked records`;
    }
    if (this.workspaceSearchSelected()) {
      return 'Workspace document search is explicit';
    }
    return 'No document search unless requested';
  }

  activeComposerScopeLabel(): string {
    const document = this.selectedDocument();
    if (document) {
      return `Using document: ${document.filename}`;
    }
    const record = this.recordScope();
    if (record) {
      const provider = this.providerForRecord(record);
      const label = provider?.singularLabel || record.kind || 'record';
      return `Using ${label}: ${record.title}`;
    }
    if (this.workspaceSearchSelected()) {
      return 'Searching workspace documents';
    }
    return 'Asking generally';
  }

  providerForRecord(record: RecordScopeDescriptor | null): ReturnType<typeof recordScopeProviderForKind> {
    if (!record) {
      return null;
    }
    return recordScopeProviderForKind(record.kind);
  }

  recordTypeTitle(record: RecordScopeDescriptor): string {
    const label = this.providerForRecord(record)?.singularLabel || record.kind || 'record';
    return label.charAt(0).toUpperCase() + label.slice(1);
  }

  private withWorkspaceSearchTool(selectedSlugs: string[]): string[] {
    const documentSearch = this.availableTools().find(tool => tool.slug === 'document_search');
    if (!documentSearch?.available) {
      return selectedSlugs;
    }
    return Array.from(new Set(['document_search', ...selectedSlugs]));
  }

  private loadBusiness(): void {
    const user = this.authService.currentUser();
    if (!user?.business_id) return;

    this.businessService.getMyBusiness().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (business) => {
        if (business?.business_id) {
          this.businessId.set(business.business_id);
          this.recordsLoaded = false;
          this.records.set([]);
          this.applyRecordScopeFromParams(this.route.snapshot.queryParamMap);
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
          slug: tool.slug,
          sideEffect: tool.side_effect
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
    // Load session list immediately — don't wait for sync
    this.loadSessionList();
    // Sync local sessions to backend in the background (non-blocking)
    this.sessionService.syncLocalToBackend().pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
  }

  private loadSessionList(): void {
    this.sessionService.loadSessions().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (sessions) => {
        if (sessions.length > 0) {
          this.activeSessionId.set(sessions[0].id);
          this.queryService.setSessionId(sessions[0].id);
          // Hydrate first session and scroll to latest messages
          this.sessionService.ensureSessionHydrated(sessions[0].id)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
              next: () => {
                this.markAskAiFmp();
                setTimeout(() => this.scrollToBottom(), 50);
              }
            });
        } else {
          this.activeSessionId.set(null);
          this.queryService.newSession();
          this.markAskAiFmp();
        }
      },
      error: () => {
        this.activeSessionId.set(null);
        this.queryService.newSession();
        this.markAskAiFmp();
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
    if (this.isRecordScoped()) {
      this.clearRecordSelection();
    }
    this.createWorkspaceSession();
  }

  private createWorkspaceSession(): void {
    this.sessionService.createSession('New Chat').pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (session) => {
        this.activeSessionId.set(session.id);
        // Sync session ID to QueryService so CE uses the same ID for memory persistence.
        // This ensures the UI session ID and CE session ID are always aligned.
        this.queryService.setSessionId(session.id);
        this.selectedTools.set([]);
        this.closeSidebarOnSmallScreen();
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
        this.closeSidebarOnSmallScreen();
        setTimeout(() => this.queryInput()?.nativeElement?.focus(), 100);
      }
    });
  }

  selectSession(sessionId: string): void {
    this.activeSessionId.set(sessionId);
    this.queryService.setSessionId(sessionId);
    this.error.set(null);
    this.closeSidebarOnSmallScreen();

    // Hydrate and scroll to bottom AFTER messages load
    this.sessionService.ensureSessionHydrated(sessionId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          // Schedule scroll after Angular renders the new messages
          setTimeout(() => this.scrollToBottom(), 50);
        }
      });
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
      this.closeSummary();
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
        } else if (result.turn_count && result.turn_count >= 3) {
          this.summaryText.set('Summary is being generated. Try again in a moment.');
        } else {
          const turns = result.turn_count || 0;
          this.summaryText.set(`Summary builds after a few exchanges (${turns}/3 turns so far).`);
        }
      },
      error: () => {
        this.summaryLoading.set(false);
        this.summaryText.set('Could not load summary.');
      }
    });
  }

  closeSummary(): void {
    this.summarySessionId.set(null);
    this.summaryText.set(null);
    this.summaryCopied.set(false);
  }

  copySummary(): void {
    const text = this.summaryText();
    if (!text) return;
    this.writeToClipboard(text).then(() => {
      if (this.summaryCopyTimer) clearTimeout(this.summaryCopyTimer);
      this.summaryCopied.set(true);
      this.summaryCopyTimer = setTimeout(() => this.summaryCopied.set(false), 2000);
    });
  }

  getSummarySessionTitle(): string {
    const sid = this.summarySessionId();
    if (!sid) return '';
    const session = this.sessions().find(s => s.id === sid);
    return session?.title || 'Chat session';
  }

  // Tool Selection - Toggle (add/remove)
  toggleToolPicker(): void {
    const newState = !this.showToolPicker();
    this.showToolPicker.set(newState);
    if (newState) this.showDocumentPicker.set(false);
    if (newState) this.showScopePicker.set(false);
  }

  toggleDocumentPicker(): void {
    const newState = !this.showDocumentPicker();
    this.showDocumentPicker.set(newState);
    if (newState) this.showToolPicker.set(false);
    if (newState) this.showScopePicker.set(false);
  }

  closeAllPopovers(): void {
    this.showToolPicker.set(false);
    this.showDocumentPicker.set(false);
    this.showScopePicker.set(false);
  }

  // ── Record Picker ──────────────────────────────────

  toggleScopePicker(): void {
    if (!this.hasRecordScopeProviders()) {
      return;
    }
    const newState = !this.showScopePicker();
    this.showScopePicker.set(newState);
    if (newState) {
      this.showToolPicker.set(false);
      this.showDocumentPicker.set(false);
      if (!this.recordsLoaded) this.loadRecordsForScope();
    }
  }

  onRecordSearchChange(value: string): void {
    this.recordSearchText.set(value);
    if (this.recordSearchTimer) clearTimeout(this.recordSearchTimer);
    this.recordSearchTimer = setTimeout(() => this.loadRecordsForScope({ forceRefresh: true }), 250);
  }

  private loadRecordsForScope(options: { forceRefresh?: boolean } = {}): void {
    const providers = this.recordScopeProviders();
    if (!providers.length) {
      this.records.set([]);
      this.recordsLoaded = true;
      return;
    }
    if (this.recordsLoaded && !options.forceRefresh && !this.recordSearchText().trim()) {
      return;
    }
    const requestId = ++this.recordSearchRequestId;
    this.isLoadingRecords.set(true);
    this.recordLoadError.set(null);
    const query = this.recordSearchText().trim() || undefined;
    forkJoin(providers.map(provider =>
      this.recordScopeApi.listRecords(provider, {
        q: query,
        page: 1,
        pageSize: provider.api.defaultPageSize,
      }).pipe(
        map(response => ({ records: response.records || [], failed: false })),
        catchError(() => of({ records: [], failed: true }))
      )
    )).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (responses: RecordScopeLoadResult[]) => {
        if (requestId !== this.recordSearchRequestId) return;
        this.records.set(this.uniqueRecords(responses.flatMap(response => response.records)));
        this.recordsLoaded = true;
        if (responses.length > 0 && responses.every(response => response.failed)) {
          this.recordLoadError.set('Records could not be loaded.');
        }
        this.isLoadingRecords.set(false);
      },
      error: () => {
        if (requestId !== this.recordSearchRequestId) return;
        this.records.set([]);
        this.recordsLoaded = true;
        this.recordLoadError.set('Records could not be loaded.');
        this.isLoadingRecords.set(false);
      }
    });
  }

  private uniqueRecords(records: RecordScopeDescriptor[]): RecordScopeDescriptor[] {
    const seen = new Set<string>();
    return records.filter(record => {
      const id = typeof record?.id === 'string' ? record.id.trim() : '';
      const title = typeof record?.title === 'string' ? record.title.trim() : '';
      const key = `${record.kind}:${id}`.toLowerCase();
      if (!id || seen.has(key)) {
        return false;
      }
      if (!title) {
        return false;
      }
      seen.add(key);
      return true;
    });
  }

  selectRecordScope(record: RecordScopeDescriptor): void {
    this.showScopePicker.set(false);
    this.recordScope.set(record);
    this.selectedDocument.set(null);
    this.workspaceSearchSelected.set(false);
    setTimeout(() => this.queryInput()?.nativeElement?.focus(), 50);
  }

  clearRecordScope(): void {
    this.showScopePicker.set(false);
    this.clearRecordSelection();
  }

  isRecordScopeSelected(record: RecordScopeDescriptor): boolean {
    const selected = this.recordScope();
    return selected?.kind === record.kind && selected.id === record.id;
  }

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    if (this.summarySessionId()) {
      this.closeSummary();
      return;
    }
    this.closeAllPopovers();
  }

  @HostListener('document:keydown', ['$event'])
  onGlobalKeydown(event: KeyboardEvent): void {
    const target = event.target as HTMLElement | null;
    if (this.isTypingTarget(target)) {
      return;
    }

    if ((event.ctrlKey || event.metaKey) && event.key === 'b') {
      event.preventDefault();
      this.toggleSidebar();
    }
  }

  private isTypingTarget(target: HTMLElement | null): boolean {
    if (!target) return false;
    const tag = target.tagName.toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return true;
    return target.isContentEditable;
  }

  onMainAreaClick(): void {
    this.closeAllPopovers();
  }

  selectTool(tool: Tool): void {
    const unavailableReason = this.toolUnavailableReason(tool);
    if (unavailableReason) {
      this.error.set(unavailableReason);
      if (tool.requires_document === true && !this.hasSelectedDocumentContext()) {
        this.maybeShowDocTip();
      }
      this.queryInput()?.nativeElement?.focus();
      return;
    }

    const current = this.selectedTools();
    const exists = current.find(t => t.tool_id === tool.tool_id);
    
    if (exists) {
      this.selectedTools.set(current.filter(t => t.tool_id !== tool.tool_id));
    } else {
      this.selectedTools.set([...current, {
        tool_id: tool.tool_id,
        name: tool.name,
        slug: tool.slug,
        sideEffect: tool.side_effect
      }]);
      this.error.set(null);
    }
    this.queryInput()?.nativeElement?.focus();
  }

  toolUnavailableReason(tool: Tool): string | null {
    // UX preflight only. Tool access and retrieval scope remain enforced by Business Service/CE/MCP.
    if (tool.disabled_by_plan === true) {
      return 'This tool is disabled by your current plan.';
    }
    if (tool.requires_document === true && !this.hasSelectedDocumentContext()) {
      return 'Select a document before using this document-scoped tool.';
    }
    return null;
  }

  private hasSelectedDocumentContext(): boolean {
    const record = this.recordScope();
    if (record && record.linkedDocumentCount > 0) {
      return true;
    }
    return !!this.selectedDocument();
  }

  isToolUnavailable(tool: Tool): boolean {
    return this.toolUnavailableReason(tool) !== null;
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
    this.clearRecordSelection();
    this.workspaceSearchSelected.set(false);
    this.dismissDocTip();
  }

  onDocumentRemoved(): void {
    this.selectedDocument.set(null);
  }

  toggleWorkspaceSearch(): void {
    const next = !this.workspaceSearchSelected();
    this.workspaceSearchSelected.set(next);
    if (next) {
      this.selectedDocument.set(null);
      this.clearRecordSelection();
      this.closeAllPopovers();
    }
    this.queryInput()?.nativeElement?.focus();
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
    const recordScope = this.recordScope();
    const idempotencyKey = this.queryService.generateIdempotencyKey();
    this.queryText = '';
    this.resetTextareaHeight();
    this.error.set(null);

    // Ensure we have an active session before proceeding.
    // If none exists, create one synchronously (local-first) so the query
    // can fire immediately. The backend save happens in the background.
    if (!this.activeSessionId()) {
      const now = new Date();
      const fallbackSessionId = `session_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      const fallbackSession: ChatSession = {
        id: fallbackSessionId,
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
    const selectedSlugs = this.selectedTools().map(t => t.slug);
    const effectiveSelectedSlugs = this.workspaceSearchSelected()
      ? this.withWorkspaceSearchTool(selectedSlugs)
      : selectedSlugs;

    const userMsg: ChatMessage = {
      id: `msg_${Date.now()}`,
      role: 'user',
      content: userMessage,
      timestamp: new Date(),
      selectedTools: effectiveSelectedSlugs,
      idempotencyKey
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
    }), true); // moveToTop: user sent a message

    this.shouldScrollToBottom = true;

    // Build options with active_tools if tools are selected
    const options: QueryOptions = {
      idempotency_key: idempotencyKey,
      session_id: querySessionId,
    };
    const provider = recordScope ? this.providerForRecord(recordScope) : null;
    if (recordScope) {
      options.record_scope = {
        domain: provider?.domain || recordScope.domain || null,
        kind: recordScope.kind,
        id: recordScope.id,
      };
    }
    if (effectiveSelectedSlugs.length > 0) {
      options.tools = effectiveSelectedSlugs;
    }
    if (this.selectedDocument()) {
      options.document_id = this.selectedDocument()!.document_id;
      options.document_filenames = [this.selectedDocument()!.filename];
      options.document_scope_origin = 'selected_document';
    }
    if (this.workspaceSearchSelected() && !options.record_scope && !options.document_id) {
      options.workspace_search_intent = true;
    }

    const retrySnapshot = this.buildRetrySnapshot(userMessage, querySessionId, idempotencyKey, options);

    this.queryService.executeQuery(this.businessId(), userMessage, options)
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
          selectedTools: effectiveSelectedSlugs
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
        // Clear the composer only if the response belongs to the active session.
        if (this.activeSessionId() === querySessionId) {
          this.clearComposerSelections();
        }
      },
      error: (err) => {
        const normalizedError = this.queryService.normalizeError(err);
        this.updateSession(querySessionId, session => ({
          ...session,
          messages: session.messages.map(m => m.isLoading ? {
            id: `msg_${Date.now()}_error`,
            role: 'assistant' as const,
            content: normalizedError.message,
            timestamp: new Date(),
            isError: true,
            retrySnapshot,
            idempotencyKey,
            traceId: normalizedError.traceId,
          } : m),
          updatedAt: new Date()
        }));
        this.saveSession(querySessionId);
        // Only show error if user is still on the session that errored
        if (this.activeSessionId() === querySessionId) {
          this.error.set(normalizedError.message);
        }
      }
    });
  }

  retryMessage(message: ChatMessage): void {
    const snapshot = message.retrySnapshot;
    if (!snapshot || this.queryingSessionIds().has(snapshot.sessionId)) {
      return;
    }
    if (this.retryRequiresConfirmation(snapshot)) {
      this.pendingRetryMessage.set(message);
      this.showRetryConfirm.set(true);
      return;
    }
    this.executeRetry(message);
  }

  confirmRetry(): void {
    const message = this.pendingRetryMessage();
    if (!message) {
      this.showRetryConfirm.set(false);
      return;
    }

    this.showRetryConfirm.set(false);
    this.pendingRetryMessage.set(null);
    this.executeRetry(message);
  }

  cancelRetryConfirm(): void {
    this.showRetryConfirm.set(false);
    this.pendingRetryMessage.set(null);
  }

  retryConfirmMessage(): string {
    const message = this.pendingRetryMessage();
    if (!message) {
      return 'Retry this query? This action may contact external or write-capable tools.';
    }
    const preview = message.content?.slice(0, 110) || 'this query';
    return `Retry "${preview}"? This action may contact external or write-capable tools.`;
  }

  private executeRetry(message: ChatMessage): void {
    const snapshot = message.retrySnapshot;
    if (!snapshot || this.queryingSessionIds().has(snapshot.sessionId)) {
      return;
    }

    this.error.set(null);
    const sessionId = snapshot.sessionId;
    this.queryingSessionIds.update(ids => { const next = new Set(ids); next.add(sessionId); return next; });
    this.updateSession(sessionId, session => ({
      ...session,
      messages: session.messages.map(m =>
        m.id === message.id
          ? { ...m, content: '', isLoading: true, isError: false }
          : m
      ),
      updatedAt: new Date()
    }));

    const options: QueryOptions = {
      tools: snapshot.selectedTools,
      record_scope: snapshot.recordScope || undefined,
      document_id: snapshot.documentId || undefined,
      document_filenames: snapshot.documentFilenames,
      document_scope_origin: snapshot.documentId ? 'selected_document' : undefined,
      workspace_search_intent: snapshot.workspaceSearchIntent,
      session_id: snapshot.sessionId,
      idempotency_key: snapshot.idempotencyKey,
    };
    const retryPerfSuffix = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const retryStartMark = `ask_ai.retry.start.${retryPerfSuffix}`;
    const retryEndMark = `ask_ai.retry.end.${retryPerfSuffix}`;
    this.markPerf(retryStartMark);

    this.queryService.executeQuery(this.businessId(), snapshot.query, options)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          this.queryingSessionIds.update(ids => { const next = new Set(ids); next.delete(sessionId); return next; });
        })
      )
      .subscribe({
        next: (response) => {
          this.markPerf(retryEndMark);
          this.measurePerf('ask_ai.retry.duration', retryStartMark, retryEndMark);
          const normalized = this.queryService.normalizeResponse(response, {
            query: snapshot.query,
            selectedTools: snapshot.selectedTools
          });
          this.updateSession(sessionId, session => ({
            ...session,
            messages: session.messages.map(m =>
              m.id === message.id ? {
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
                traceId: normalized?.traceId,
                idempotencyKey: snapshot.idempotencyKey,
              } : m
            ),
            updatedAt: new Date()
          }));
          this.saveSession(sessionId);
          if (this.activeSessionId() === sessionId) {
            this.shouldScrollToBottom = true;
          }
        },
        error: (err) => {
          this.markPerf(retryEndMark);
          this.measurePerf('ask_ai.retry.duration', retryStartMark, retryEndMark);
          const normalizedError = this.queryService.normalizeError(err);
          this.updateSession(sessionId, session => ({
            ...session,
            messages: session.messages.map(m =>
              m.id === message.id ? {
                ...m,
                content: normalizedError.message,
                timestamp: new Date(),
                isLoading: false,
                isError: true,
                retrySnapshot: snapshot,
                traceId: normalizedError.traceId,
              } : m
            ),
            updatedAt: new Date()
      }));
      this.saveSession(sessionId);
      if (this.activeSessionId() === sessionId) {
        this.error.set(normalizedError.message);
      }
    }
  });
  }

  isRetryingMessage(message: ChatMessage): boolean {
    const sessionId = message.retrySnapshot?.sessionId;
    return sessionId ? this.queryingSessionIds().has(sessionId) : false;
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

  autoGrowTextarea(event: Event): void {
    const textarea = event.target as HTMLTextAreaElement;
    if (!textarea) return;
    textarea.style.height = 'auto';
    textarea.style.height = textarea.scrollHeight + 'px';
  }

  private resetTextareaHeight(): void {
    const el = this.queryInput()?.nativeElement;
    if (el) {
      el.style.height = 'auto';
    }
  }

  useSuggestedPrompt(prompt: string): void {
    this.queryText = prompt;
    this.onSubmit();
  }

  private buildRetrySnapshot(
    query: string,
    sessionId: string,
    idempotencyKey: string,
    options: QueryOptions
  ): QueryRetrySnapshot {
    return {
      query,
      selectedTools: [...(options.tools || [])],
      selectedToolSideEffects: (options.tools || []).length > 0
        ? this.selectedTools().map(tool => tool.sideEffect || 'external_write')
        : [],
      recordScope: options.record_scope ? { ...options.record_scope } : null,
      documentId: options.document_id || null,
      documentFilename: this.selectedDocument()?.filename || null,
      documentFilenames: [...(options.document_filenames || [])],
      workspaceSearchIntent: options.workspace_search_intent === true,
      sessionId,
      idempotencyKey,
      createdAt: new Date().toISOString(),
    };
  }

  private retryRequiresConfirmation(snapshot: QueryRetrySnapshot): boolean {
    return (snapshot.selectedToolSideEffects || []).some(effect =>
      effect !== 'none' && effect !== 'read'
    );
  }

  private markAskAiFmp(): void {
    if (this.askAiFmpMarked) {
      return;
    }
    this.askAiFmpMarked = true;
    this.markPerf('ask_ai.fmp.end');
    this.measurePerf('ask_ai.fmp.duration', 'ask_ai.fmp.start', 'ask_ai.fmp.end');
  }

  private markPerf(name: string): void {
    if (typeof performance !== 'undefined' && typeof performance.mark === 'function') {
      performance.mark(name);
    }
  }

  private measurePerf(name: string, start: string, end: string): void {
    if (typeof performance === 'undefined' || typeof performance.measure !== 'function') {
      return;
    }
    try {
      performance.measure(name, start, end);
    } catch {
      // Missing marks are non-critical and should never affect user flow.
    }
  }

  private updateActiveSession(updater: (session: ChatSession) => ChatSession, moveToTop: boolean = false): void {
    const activeId = this.activeSessionId();
    if (!activeId) return;
    this.updateSession(activeId, updater, moveToTop);
  }

  /** Update a specific session by ID — works even if it's not the active session */
  private updateSession(sessionId: string, updater: (session: ChatSession) => ChatSession, moveToTop: boolean = false): void {
    const session = this.sessions().find(s => s.id === sessionId);
    if (session) {
      const updated = updater(session);
      this.sessionService.updateLocalSession(updated, moveToTop);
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

  private closeSidebarOnSmallScreen(): void {
    if (typeof window !== 'undefined' && window.matchMedia('(max-width: 1023px)').matches) {
      this.showSidebar.set(false);
    }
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

  copyMessage(message: ChatMessage): void {
    if (!message.content) return;
    this.writeToClipboard(message.content).then(() => {
      if (this.copyResetTimer) clearTimeout(this.copyResetTimer);
      this.copiedMessageId.set(message.id);
      this.copyResetTimer = setTimeout(() => this.copiedMessageId.set(null), 2000);
    });
  }

  copyCodeBlockFromMessage(event: MouseEvent, messageId: string): void {
    const target = event.target as HTMLElement | null;
    const pre = target?.closest('pre');
    if (!pre) return;

    const codeText = pre.textContent?.trim();
    if (!codeText) return;

    event.stopPropagation();
    this.writeToClipboard(codeText).then(() => {
      if (this.copyResetTimer) clearTimeout(this.copyResetTimer);
      this.copiedMessageId.set(messageId);
      this.copyResetTimer = setTimeout(() => this.copiedMessageId.set(null), 2000);
    });
  }

  private writeToClipboard(value: string): Promise<void> {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      return navigator.clipboard.writeText(value).catch(() => this.copyWithTextarea(value));
    }
    return this.copyWithTextarea(value);
  }

  private copyWithTextarea(value: string): Promise<void> {
    return new Promise((resolve) => {
      const textarea = document.createElement('textarea');
      textarea.value = value;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      resolve();
    });
  }

  getMessageSources(message: ChatMessage) {
    return message.sources || [];
  }

  getRecordScopeCoverage(message: ChatMessage): string | null {
    const recordScope = message.structuredData?.['record_scope'] as Record<string, unknown> | undefined;
    if (recordScope) {
      const provider = recordScopeProviderForKind(String(recordScope['kind'] || ''));
      return provider?.responseCoverageLabel(recordScope) || this.genericRecordCoverageLabel(recordScope);
    }
    return null;
  }

  getAnswerBasisLabel(message: ChatMessage): string | null {
    const basis = String(message.contextStrategy?.actual?.answer_basis || '').trim();
    switch (basis) {
      case 'model':
        return 'No documents consulted';
      case 'selected_document':
        return 'Answered from selected document';
      case 'selected_record_documents':
        return 'Answered from selected record documents';
      case 'workspace_documents':
        return 'Searched workspace documents';
      case 'external_or_tool':
        return 'Used tools or external research';
      case 'no_linked_documents':
        return 'No linked documents in this record';
      case 'documents':
        return 'Used document evidence';
      default:
        return null;
    }
  }

  shouldShowScopeNudge(message: ChatMessage): boolean {
    const actual = message.contextStrategy?.actual;
    if (!actual?.document_intent_without_scope || actual.workspace_search_intent) {
      return false;
    }
    if (actual.scope_mode === 'continued') {
      return false;
    }
    if (this.getMessageSources(message).length > 0) {
      return false;
    }
    return this.cachedDocFilenames().length > 0 && actual.answer_basis === 'model';
  }

  private genericRecordCoverageLabel(scopeData: Record<string, unknown>): string {
    const linkedDocuments = Number(scopeData['linked_document_count'] || 0);
    const documentLabel = linkedDocuments === 1 ? '1 linked document' : `${linkedDocuments} linked documents`;
    return `Answered from ${documentLabel} in this record`;
  }

  hasLaterAssistantSuccess(message: ChatMessage): boolean {
    if (!message.isError) return false;
    const currentMessages = this.messages();
    const messageIndex = currentMessages.findIndex(m => m.id === message.id);
    if (messageIndex < 0) return false;
    return currentMessages.slice(messageIndex + 1).some(m =>
      m.role === 'assistant' && !m.isError && !m.isLoading && !!m.content?.trim()
    );
  }

  getTokenTotal(message: ChatMessage): number {
    const usage = message.tokenUsage as any;
    if (!usage) return 0;
    // CE returns {pass1: {total}, pass2: {total}, combined: {total}}
    if (usage.combined?.total) return usage.combined.total;
    // Flat format: {total}
    if (typeof usage.total === 'number') return usage.total;
    // Flat format: {pass1_input, pass1_output, pass2_input, pass2_output}
    const p1 = (usage.pass1_input || 0) + (usage.pass1_output || 0);
    const p2 = (usage.pass2_input || 0) + (usage.pass2_output || 0);
    if (p1 + p2 > 0) return p1 + p2;
    // Nested pass1/pass2 without combined
    const p1t = usage.pass1?.total || 0;
    const p2t = usage.pass2?.total || 0;
    return p1t + p2t;
  }

  formatSourceLabel(source: { label?: string; locator?: string | null }): string {
    const label = source.label || 'Source';
    return source.locator ? `${label} - ${source.locator}` : label;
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
