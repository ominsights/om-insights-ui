/**
 * Owner Chat Component
 * AI chat interface with explicit record selection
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
import { finalize } from 'rxjs/operators';
import { QueryOptions, QueryService } from '@core/services/query.service';
import { BusinessService } from '@core/services/business.service';
import { AuthService } from '@core/services/auth.service';
import { ToolService } from '@core/services/tool.service';
import { SessionService, ChatSession, ChatMessage, QueryRetrySnapshot } from '@core/services/session.service';
import { IdentityScopeService } from '@core/services/identity-scope.service';
import { Tool, ToolSideEffect } from '@core/models/tool.model';
import { Project } from '@core/models/business.model';
import { getToolIcon } from '@core/utils/tool-icon.util';
import { MarkdownPipe } from '@shared/pipes';
import { DocumentPickerComponent } from '@shared/components/data-display/document-picker/document-picker.component';
import { ResponsiveOverlayComponent } from '@shared/components/modals/responsive-overlay/responsive-overlay.component';
import { ConfirmDialogComponent } from '@shared/components/modals';
import { LegalMatterApiService } from '../../../verticals/legal/services/legal-matter-api.service';
import { LegalMatter } from '../../../verticals/legal/models/legal-matter.model';

interface SelectedTool {
  tool_id: string;
  name: string;
  slug: string;
  sideEffect?: ToolSideEffect;
}

type SelectedTools = SelectedTool[];

interface MatterChatScope {
  matterId: string;
  title: string;
  linkedDocumentCount: number;
}

interface ProjectChatScope {
  projectId: string;
  title: string;
  documentCount: number;
}

@Component({
  selector: 'app-owner-chat',
  standalone: true,
  imports: [FormsModule, RouterLink, MarkdownPipe, DocumentPickerComponent, ResponsiveOverlayComponent, ConfirmDialogComponent],
  providers: [LegalMatterApiService],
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
  private readonly legalMatterApi = inject(LegalMatterApiService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  // UI State
  queryText = '';
  showSidebar = signal(true);
  showToolPicker = signal(false);
  isLoadingSessions = this.sessionService.isLoading;
  error = signal<string | null>(null);
  private shouldScrollToBottom = false;
  readonly matterScope = signal<MatterChatScope | null>(null);
  readonly projectScope = signal<ProjectChatScope | null>(null);
  readonly isMatterScoped = computed(() => !!this.matterScope());
  readonly isProjectScoped = computed(() => !!this.projectScope());
  readonly isRecordScoped = computed(() => this.isMatterScoped() || this.isProjectScoped());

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

  // Scope picker state
  readonly matters = signal<LegalMatter[]>([]);
  readonly projects = signal<Project[]>([]);
  readonly showScopePicker = signal(false);
  readonly recordSearchText = signal('');
  readonly isLoadingMatters = signal(false);
  readonly isLoadingProjects = signal(false);
  readonly matterLoadError = signal<string | null>(null);
  readonly projectLoadError = signal<string | null>(null);
  private mattersLoaded = false;
  private projectsLoaded = false;
  private matterSearchTimer: ReturnType<typeof setTimeout> | null = null;
  private matterSearchRequestId = 0;

  readonly filteredProjects = computed(() => {
    const query = this.recordSearchText().trim().toLowerCase();
    if (!query) {
      return this.projects();
    }
    return this.projects().filter(project => project.name.toLowerCase().includes(query));
  });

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
    if (this.matterScope()) {
      return [
        { icon: '📄', text: 'What did the last order say?' },
        { icon: '✅', text: 'What directions are still pending?' },
        { icon: '🔎', text: 'Where are costs or compliance mentioned?' },
        { icon: '📌', text: 'What is not found in the linked matter sources?' },
      ];
    }
    if (this.projectScope()) {
      return [
        { icon: '📄', text: 'Summarize the documents in this project' },
        { icon: '🔎', text: 'Which documents mention the key risks?' },
        { icon: '✅', text: 'What action items appear in this project?' },
        { icon: '📌', text: 'What is not found in the linked project sources?' },
      ];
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
    this.initMatterScopeFromRoute();
    if (typeof window !== 'undefined' && window.matchMedia('(max-width: 1023px)').matches) {
      this.showSidebar.set(false);
    }
    this.destroyRef.onDestroy(() => {
      if (this.copyResetTimer) clearTimeout(this.copyResetTimer);
      if (this.summaryCopyTimer) clearTimeout(this.summaryCopyTimer);
      if (this.docTipTimer) clearTimeout(this.docTipTimer);
      if (this.matterSearchTimer) clearTimeout(this.matterSearchTimer);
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

  private initMatterScopeFromRoute(): void {
    this.applyRecordScopeFromParams(this.route.snapshot.queryParamMap);

    let skippedInitialEmission = false;
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(params => {
      if (!skippedInitialEmission) {
        skippedInitialEmission = true;
        return;
      }
      if (this.applyRecordScopeFromParams(params) && this.hasBusinessRegistered()) {
        this.loadSessions();
      }
    });
  }

  private applyRecordScopeFromParams(params: ParamMap): boolean {
    const matterId = (params.get('matter_id') || '').trim();
    const projectId = (params.get('project_id') || '').trim();
    const previousScopeKey = this.recordScopeKey();
    if (matterId) {
      const rawCount = Number(params.get('linked_documents') || 0);
      this.clearGenericScopeSelections();
      this.matterScope.set({
        matterId,
        title: (params.get('matter_title') || 'this matter').trim() || 'this matter',
        linkedDocumentCount: Number.isFinite(rawCount) && rawCount > 0 ? rawCount : 0,
      });
      this.projectScope.set(null);
      this.showSidebar.set(false);
      return previousScopeKey !== this.recordScopeKey();
    }
    if (projectId) {
      const rawCount = Number(params.get('project_documents') || 0);
      this.clearGenericScopeSelections();
      this.projectScope.set({
        projectId,
        title: (params.get('project_title') || 'this project').trim() || 'this project',
        documentCount: Number.isFinite(rawCount) && rawCount > 0 ? rawCount : 0,
      });
      this.matterScope.set(null);
      this.showSidebar.set(false);
      return previousScopeKey !== this.recordScopeKey();
    }
    if (!previousScopeKey) {
      return false;
    }
    this.matterScope.set(null);
    this.projectScope.set(null);
    this.showSidebar.set(true);
    return true;
  }

  private clearGenericScopeSelections(): void {
    this.selectedTools.set([]);
    this.selectedDocument.set(null);
  }

  private recordScopeKey(): string | null {
    const matter = this.matterScope();
    if (matter) {
      return `matter:${matter.matterId}`;
    }
    const project = this.projectScope();
    return project ? `project:${project.projectId}` : null;
  }

  private scopedSessionId(): string | null {
    const matter = this.matterScope();
    if (matter) {
      return `matter_chat_${matter.matterId}`;
    }
    const project = this.projectScope();
    return project ? `project_chat_${project.projectId}` : null;
  }

  private scopedSessionTitle(): string {
    const matter = this.matterScope();
    if (matter) {
      return `Matter: ${matter.title}`;
    }
    const project = this.projectScope();
    return project ? `Project: ${project.title}` : 'New Chat';
  }

  activeScopeTitle(): string {
    if (this.matterScope()) {
      return 'Matter selected';
    }
    if (this.projectScope()) {
      return 'Project selected';
    }
    return 'Ask AI';
  }

  activeScopeSubtitle(): string {
    if (this.matterScope()) {
      return 'Matter';
    }
    if (this.projectScope()) {
      return 'Project';
    }
    return 'Documents and tools';
  }

  activePlaceholder(): string {
    if (this.matterScope()) {
      return 'Ask about this matter...';
    }
    if (this.projectScope()) {
      return 'Ask about this project...';
    }
    return 'Ask anything, or choose a document/tool...';
  }

  activeScopeChip(): string {
    const matter = this.matterScope();
    if (matter) {
      return matter.title;
    }
    const project = this.projectScope();
    if (project) {
      return project.title;
    }
    return 'Workspace scope';
  }

  activeScopeCoverageLabel(): string {
    const matter = this.matterScope();
    if (matter) {
      const label = matter.linkedDocumentCount === 1 ? '1 linked document' : `${matter.linkedDocumentCount} linked documents`;
      return `${label} · court timeline · verified directions`;
    }
    const project = this.projectScope();
    if (project) {
      const label = project.documentCount === 1 ? '1 project document' : `${project.documentCount} project documents`;
      return `${label} · project-only search`;
    }
    return 'Workspace documents and selected tools';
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
    if (this.isRecordScoped()) {
      this.loadScopedSession();
      return;
    }
    // Load session list immediately — don't wait for sync
    this.loadSessionList();
    // Sync local sessions to backend in the background (non-blocking)
    this.sessionService.syncLocalToBackend().pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
  }

  private loadScopedSession(): void {
    const sessionId = this.scopedSessionId();
    if (!sessionId) {
      this.markAskAiFmp();
      return;
    }
    const now = new Date();
    this.activeSessionId.set(sessionId);
    this.queryService.setSessionId(sessionId);
    this.sessionService.updateLocalSession({
      id: sessionId,
      title: this.scopedSessionTitle(),
      messages: [],
      createdAt: now,
      updatedAt: now,
      isHydrated: false,
      isHydrating: true,
    }, false, { persist: false });
    this.sessionService.ensureSessionHydrated(sessionId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.markAskAiFmp();
          setTimeout(() => this.scrollToBottom(), 50);
        },
        error: () => this.markAskAiFmp(),
      });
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
      return;
    }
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

  // ── Scope Picker ──────────────────────────────────

  toggleScopePicker(): void {
    const newState = !this.showScopePicker();
    this.showScopePicker.set(newState);
    if (newState) {
      this.showToolPicker.set(false);
      this.showDocumentPicker.set(false);
      if (!this.mattersLoaded) this.loadMattersForScope();
      if (!this.projectsLoaded) this.loadProjectsForScope();
    }
  }

  onRecordSearchChange(value: string): void {
    this.recordSearchText.set(value);
    if (this.matterSearchTimer) clearTimeout(this.matterSearchTimer);
    this.matterSearchTimer = setTimeout(() => this.loadMattersForScope({ forceRefresh: true }), 250);
  }

  private loadMattersForScope(options: { forceRefresh?: boolean } = {}): void {
    if (this.mattersLoaded && !options.forceRefresh && !this.recordSearchText().trim()) {
      return;
    }
    const requestId = ++this.matterSearchRequestId;
    this.isLoadingMatters.set(true);
    this.matterLoadError.set(null);
    this.legalMatterApi.listMatters({
      q: this.recordSearchText().trim() || undefined,
      page: 1,
      page_size: 25,
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        if (requestId !== this.matterSearchRequestId) return;
        this.matters.set(response.matters || []);
        this.mattersLoaded = true;
        this.isLoadingMatters.set(false);
      },
      error: () => {
        if (requestId !== this.matterSearchRequestId) return;
        this.matters.set([]);
        this.mattersLoaded = true;
        this.matterLoadError.set('Matters could not be loaded.');
        this.isLoadingMatters.set(false);
      }
    });
  }

  private loadProjectsForScope(): void {
    this.isLoadingProjects.set(true);
    this.projectLoadError.set(null);
    this.businessService.getProjectsWithDocuments().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (projects) => {
        this.projects.set(projects || []);
        this.projectsLoaded = true;
        this.isLoadingProjects.set(false);
      },
      error: () => {
        this.projects.set([]);
        this.projectsLoaded = true;
        this.projectLoadError.set('Projects could not be loaded. Try again from Projects.');
        this.isLoadingProjects.set(false);
      }
    });
  }

  selectProjectScope(project: Project): void {
    this.showScopePicker.set(false);
    this.router.navigate(['/my/chat'], {
      queryParams: {
        project_id: project.id,
        project_title: project.name,
        project_documents: project.documents?.length ?? 0,
      },
    });
  }

  selectMatterScope(matter: LegalMatter): void {
    this.showScopePicker.set(false);
    this.router.navigate(['/my/chat'], {
      queryParams: {
        matter_id: matter.matter_id,
        matter_title: matter.title,
        linked_documents: matter.linked_document_ids?.length ?? 0,
      },
    });
  }

  clearRecordScope(): void {
    this.showScopePicker.set(false);
    this.router.navigate(['/my/chat']);
  }

  isMatterScopeSelected(matter: LegalMatter): boolean {
    return this.matterScope()?.matterId === matter.matter_id;
  }

  isProjectScopeSelected(project: Project): boolean {
    return this.projectScope()?.projectId === project.id;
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
      if (tool.requires_document === true && !this.selectedDocument()) {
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
    if (tool.disabled_by_plan === true) {
      return 'This tool is disabled by your current plan.';
    }
    if (tool.requires_document === true && !this.selectedDocument()) {
      return 'Select a document before using this document-scoped tool.';
    }
    return null;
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
    const matterScope = this.matterScope();
    const projectScope = this.projectScope();
    const isRecordScoped = !!matterScope || !!projectScope;
    const selectedToolNames = isRecordScoped ? [] : this.selectedTools().map(t => t.name);
    const idempotencyKey = this.queryService.generateIdempotencyKey();
    this.queryText = '';
    this.resetTextareaHeight();
    this.error.set(null);

    // Ensure we have an active session before proceeding.
    // If none exists, create one synchronously (local-first) so the query
    // can fire immediately. The backend save happens in the background.
    if (!this.activeSessionId()) {
      const now = new Date();
      const fallbackSessionId = this.scopedSessionId() || `session_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      const fallbackSession: ChatSession = {
        id: fallbackSessionId,
        title: isRecordScoped ? this.scopedSessionTitle() : 'New Chat',
        messages: [],
        createdAt: now,
        updatedAt: now,
        isHydrated: true,
      };
      this.sessionService.updateLocalSession(fallbackSession);
      this.activeSessionId.set(fallbackSession.id);
      this.queryService.setSessionId(fallbackSession.id);
      // Fire-and-forget: persist to backend
      if (!isRecordScoped) {
        this.sessionService.saveSession(fallbackSession).pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
      }
    }

    // Track this session as querying
    const querySessionId = this.activeSessionId()!;
    this.queryingSessionIds.update(ids => { const next = new Set(ids); next.add(querySessionId); return next; });
    const selectedSlugs = isRecordScoped ? [] : this.selectedTools().map(t => t.slug);

    const userMsg: ChatMessage = {
      id: `msg_${Date.now()}`,
      role: 'user',
      content: userMessage,
      timestamp: new Date(),
      toolUsed: selectedToolNames[0],
      toolsUsed: selectedToolNames,
      selectedTools: selectedSlugs,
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
    if (matterScope) {
      options.matter_id = matterScope.matterId;
    } else if (projectScope) {
      options.project_id = projectScope.projectId;
    } else {
      if (selectedSlugs.length > 0) options.tools = selectedSlugs;
      if (this.selectedDocument()) {
        options.document_id = this.selectedDocument()!.document_id;
        options.document_filenames = [this.selectedDocument()!.filename];
        options.document_scope_origin = 'selected_document';
      }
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
        // Only clear generic tools/document scope if user is still on the same session.
        if (this.activeSessionId() === querySessionId) {
          if (!this.isRecordScoped()) {
            this.selectedTools.set([]);
            this.selectedDocument.set(null);
          }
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
      document_id: snapshot.documentId || undefined,
      matter_id: snapshot.matterId || undefined,
      project_id: snapshot.projectId || undefined,
      document_filenames: snapshot.documentFilenames,
      document_scope_origin: snapshot.documentId ? 'selected_document' : undefined,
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
      selectedToolSideEffects: options.matter_id || options.project_id ? [] : this.selectedTools().map(tool => tool.sideEffect || 'external_write'),
      documentId: options.document_id || null,
      matterId: options.matter_id || null,
      projectId: options.project_id || null,
      documentFilename: this.selectedDocument()?.filename || null,
      documentFilenames: [...(options.document_filenames || [])],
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
    const matterScope = message.structuredData?.['matter_scope'] as Record<string, unknown> | undefined;
    if (matterScope) {
      const linkedDocuments = Number(matterScope['linked_document_count'] || 0);
      const timelineEvents = Number(matterScope['timeline_event_count'] || 0);
      const verifiedDirections = Number(matterScope['verified_obligation_count'] || 0);
      const documentLabel = linkedDocuments === 1 ? '1 linked document' : `${linkedDocuments} linked documents`;
      const timelineLabel = timelineEvents === 1 ? '1 court event' : `${timelineEvents} court events`;
      const directionLabel = verifiedDirections === 1 ? '1 verified direction' : `${verifiedDirections} verified directions`;
      return `Answered from ${documentLabel}, ${timelineLabel}, and ${directionLabel}`;
    }
    const projectScope = message.structuredData?.['project_scope'] as Record<string, unknown> | undefined;
    if (projectScope) {
      const linkedDocuments = Number(projectScope['linked_document_count'] || 0);
      const documentLabel = linkedDocuments === 1 ? '1 project document' : `${linkedDocuments} project documents`;
      return `Answered from ${documentLabel} in this project`;
    }
    return null;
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
