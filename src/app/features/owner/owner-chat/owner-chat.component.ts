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

import { Component, DestroyRef, inject, signal, computed, effect, OnInit, ElementRef, viewChild, AfterViewChecked, HostListener, ChangeDetectionStrategy } from '@angular/core';

import { FormsModule } from '@angular/forms';
import { ActivatedRoute, ParamMap, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { forkJoin, of } from 'rxjs';
import { catchError, finalize, map } from 'rxjs/operators';
import { QueryOptions, QueryService } from '@core/services/query.service';
import { BusinessService } from '@core/services/business.service';
import { AuthService } from '@core/services/auth.service';
import { ToolService } from '@core/services/tool.service';
import { KnowledgeBaseService } from '@core/services/knowledge-base.service';
import { SessionService, ChatSession, ChatMessage, QueryRetrySnapshot } from '@core/services/session.service';
import { isMainAskAiSession } from '@core/services/chat-session-surface';
import { IdentityScopeService } from '@core/services/identity-scope.service';
import { RecordScopeApiService } from '@core/services/record-scope-api.service';
import { RecordScopeDescriptor } from '@core/contracts/record-scope.contract';
import { KBEntry } from '@core/models';
import { AskAiActiveContext, AskAiSelectedContextMutation, ResponseMode, Tool } from '@core/models/tool.model';
import { getToolIcon } from '@core/utils/tool-icon.util';
import {
  AnswerProfile,
  cloneRecordScope,
  cloneScopeClarification,
  cloneSelectedDocument,
  ComposerSessionState,
  emptyComposerSessionState,
  hasComposerIntent,
  NO_ACTIVE_SESSION_COMPOSER_KEY,
  sanitizeKnowledgeEntriesForState,
  sanitizeComposerSessionState,
  ScopeClarification,
  SelectedTool,
  SelectedTools,
} from './owner-chat-composer-state';
import {
  AskAiActiveScope,
  recordScopeRouteQueryParams,
} from './ask-ai-scope-session';
import {
  buildOwnerChatSelectedContextMutation,
  seedComposerStateFromActiveContext,
  shouldResetContextClearRequestAfterSubmit,
} from './owner-chat-selected-context';
import { MarkdownPipe } from '@shared/pipes';
import { DocumentPickerComponent } from '@shared/components/data-display/document-picker/document-picker.component';
import { ResponsiveOverlayComponent } from '@shared/components/modals/responsive-overlay/responsive-overlay.component';
import { ConfirmDialogComponent } from '@shared/components/modals';
import {
  RECORD_SCOPE_PROVIDERS,
  recordScopeProviderForDomain,
  recordScopeProviderForKind,
  recordScopeProviderForScope,
} from '../../../verticals/vertical-manifest';
import {
  BookOpen,
  ChevronDown,
  FileText,
  Folder,
  LucideAngularModule,
  LucideIconProvider,
  LUCIDE_ICONS,
  Plus,
  Search,
  Send,
  Sparkles,
  Wrench,
  X,
} from 'lucide-angular';

type RecordScopeLoadResult = { records: RecordScopeDescriptor[]; failed: boolean };
type ComposerPanel = 'add_context' | 'tools' | 'documents' | 'records' | 'knowledge' | null;
type ComposerRecommendationAction = 'ask_generally' | 'search_workspace' | 'choose_document' | 'prompt';

interface AnswerProfileOption {
  id: AnswerProfile;
  label: string;
  responseMode: ResponseMode;
}

interface ComposerRecommendation {
  label: string;
  action: ComposerRecommendationAction;
  prompt?: string;
}

const WORKSPACE_DOCUMENT_SEARCH_TOOL_SLUG = 'document_search';

@Component({
  selector: 'app-owner-chat',
  standalone: true,
  imports: [FormsModule, RouterLink, MarkdownPipe, DocumentPickerComponent, ResponsiveOverlayComponent, ConfirmDialogComponent, LucideAngularModule],
  providers: [
    {
      provide: LUCIDE_ICONS,
      multi: true,
      useValue: new LucideIconProvider({ BookOpen, ChevronDown, FileText, Folder, Plus, Search, Send, Sparkles, Wrench, X }),
    },
  ],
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
  private readonly knowledgeBaseService = inject(KnowledgeBaseService);
  private readonly sessionService = inject(SessionService);
  private readonly identityScope = inject(IdentityScopeService);
  private readonly recordScopeApi = inject(RecordScopeApiService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  // UI State
  queryText = '';
  showSidebar = signal(true);
  readonly activeComposerPanel = signal<ComposerPanel>(null);
  readonly showToolPicker = computed(() => this.activeComposerPanel() === 'tools');
  isLoadingSessions = this.sessionService.isLoading;
  error = signal<string | null>(null);
  private shouldScrollToBottom = false;
  readonly recordScope = signal<RecordScopeDescriptor | null>(null);
  readonly workspaceSearchSelected = signal(false);
  readonly answerProfile = signal<AnswerProfile>('auto');
  readonly scopeClarification = signal<ScopeClarification | null>(null);
  readonly answerProfiles: AnswerProfileOption[] = [
    { id: 'auto', label: 'Auto', responseMode: 'auto' },
    { id: 'brief', label: 'Brief', responseMode: 'summary' },
    { id: 'detailed', label: 'Detailed', responseMode: 'detailed' },
    { id: 'table', label: 'Table', responseMode: 'tabular' },
  ];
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

  // Knowledge Base selector state
  readonly knowledgeEntries = signal<KBEntry[]>([]);
  readonly selectedKnowledgeEntries = signal<KBEntry[]>([]);
  readonly knowledgeLoading = signal(false);
  readonly knowledgeLoadError = signal<string | null>(null);
  readonly showKnowledgePicker = computed(() => this.activeComposerPanel() === 'knowledge');
  readonly selectableKnowledgeEntries = computed(() => this.knowledgeEntries().filter(entry => entry.is_active));

  // Document picker state
  readonly selectedDocument = signal<{ document_id: string; filename: string } | null>(null);
  readonly showDocumentPicker = computed(() => this.activeComposerPanel() === 'documents');
  readonly showRetryConfirm = signal(false);
  readonly pendingRetryMessage = signal<ChatMessage | null>(null);

  // Record picker state
  readonly records = signal<RecordScopeDescriptor[]>([]);
  readonly showScopePicker = computed(() => this.activeComposerPanel() === 'records');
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
  private textareaResizeTimer: ReturnType<typeof setTimeout> | null = null;
  // Composer context is session-owned so typing, scopes, and picker choices cannot bleed across chats.
  private readonly composerSessionStates = signal<Record<string, ComposerSessionState>>({});
  private currentComposerStateKey = NO_ACTIVE_SESSION_COMPOSER_KEY;
  private sessionAutoSelectionLocked = false;
  private readonly contextClearRequested = signal(false);

  // Session State - now from service
  sessions = this.sessionService.sessions;
  activeSessionId = signal<string | null>(null);
  readonly sidebarSessions = computed(() => this.sessions().filter(session =>
    isMainAskAiSession(session.surface, session.documentId)
  ));
  private lastSessionFocusRefreshAt = 0;
  private readonly activeSessionGuard = effect(() => {
    const activeId = this.activeSessionId();
    if (!activeId) {
      return;
    }
    const exists = this.sidebarSessions().some(session => session.id === activeId);
    if (exists) {
      return;
    }
    queueMicrotask(() => this.handleMissingActiveSession(activeId));
  });
  readonly activeAskAiScope = computed<AskAiActiveScope>(() => {
    const document = this.selectedDocument();
    if (document) {
      return { mode: 'document', document };
    }
    const record = this.recordScope();
    if (record) {
      return { mode: 'record', record };
    }
    if (this.workspaceSearchSelected()) {
      return { mode: 'workspace' };
    }
    return { mode: 'general' };
  });
  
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

  readonly composerRecommendations = computed<ComposerRecommendation[]>(() => {
    const recordScope = this.recordScope();
    if (recordScope?.suggestedPrompts?.length) {
      return recordScope.suggestedPrompts.slice(0, 3).map(prompt => ({
        label: prompt.text,
        action: 'prompt',
        prompt: prompt.text,
      }));
    }

    const document = this.selectedDocument();
    if (document) {
      const filename = document.filename.length > 34 ? `${document.filename.slice(0, 34)}...` : document.filename;
      return [
        { label: 'Summarize this document', action: 'prompt', prompt: `Summarize ${filename}` },
        { label: 'Find key dates', action: 'prompt', prompt: `What are the key dates in ${filename}?` },
        { label: 'List risks', action: 'prompt', prompt: `What risks should I notice in ${filename}?` },
      ];
    }

    const recommendations: ComposerRecommendation[] = [];
    if (this.cachedDocFilenames().length > 0) {
      recommendations.push(
        { label: 'Search workspace', action: 'search_workspace' },
        { label: 'Choose document', action: 'choose_document' },
      );
    }
    return recommendations;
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
      if (this.textareaResizeTimer) clearTimeout(this.textareaResizeTimer);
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
    const previousScopeKey = this.recordScopeKey();
    const providerScope = this.recordScopeFromRouteParams(params);
    if (providerScope) {
      this.activateRecordScopedSession(providerScope, { hydrate: true });
      return previousScopeKey !== this.recordScopeKey();
    }
    if (!previousScopeKey) {
      return false;
    }
    this.showSidebar.set(true);
    this.clearRecordSelection({ updateRoute: false });
    return true;
  }

  private clearRecordSelection(
    options: { updateRoute?: boolean; preserveDocument?: boolean; preserveWorkspace?: boolean } = {},
  ): void {
    const updateRoute = options.updateRoute ?? true;
    const nextState = emptyComposerSessionState({
      queryText: this.queryText,
      selectedDocument: options.preserveDocument ? cloneSelectedDocument(this.selectedDocument()) : null,
      recordScope: null,
      workspaceSearchSelected: options.preserveWorkspace ? this.workspaceSearchSelected() : false,
      selectedTools: this.selectedTools().map(tool => ({ ...tool })),
      selectedKnowledgeEntries: this.selectedKnowledgeEntries().map(entry => ({ ...entry })),
      contextClearRequested: true,
      answerProfile: this.answerProfile(),
      scopeClarification: null,
    });
    if (updateRoute && this.routeHasRecordScopeParams()) {
      this.clearRecordScopeRoute();
    }
    this.applyComposerState(this.sanitizeComposerState(nextState));
    this.persistComposerState();
  }

  private routeHasRecordScopeParams(): boolean {
    const params = this.route.snapshot.queryParamMap;
    return RECORD_SCOPE_PROVIDERS.some(provider => params.has(provider.routeParams.id));
  }

  private clearRecordScopeRoute(): void {
    void this.router.navigate(['/my/chat'], { replaceUrl: true });
  }

  private recordScopeFromRouteParams(params: ParamMap): RecordScopeDescriptor | null {
    for (const provider of RECORD_SCOPE_PROVIDERS) {
      const descriptor = provider.descriptorFromRouteParam(name => params.get(name));
      if (descriptor) {
        return descriptor;
      }
    }
    return null;
  }

  private recordScopeKey(): string | null {
    const record = this.recordScope();
    if (record) {
      return `${record.domain || ''}:${record.kind}:${record.id}`;
    }
    return null;
  }

  private activateRecordScopedSession(
    record: RecordScopeDescriptor,
    options: { hydrate?: boolean; updateRoute?: boolean; transferCurrentComposer?: boolean } = {},
  ): void {
    const seedState = {
      ...(options.transferCurrentComposer ? this.captureComposerState() : {}),
      selectedDocument: null,
      recordScope: record,
      workspaceSearchSelected: false,
      contextClearRequested: false,
      scopeClarification: null,
    };
    const activeId = this.activeSessionId();
    if (activeId) {
      this.patchComposerStateKey(this.composerStateKeyForSession(activeId), seedState, { applyIfCurrent: true });
    } else {
      this.applyComposerState(this.sanitizeComposerState(emptyComposerSessionState(seedState)));
      this.persistComposerState();
    }
    if (options.updateRoute) {
      this.writeRecordScopeToRoute(record);
    }
    void options.hydrate;
  }

  private writeRecordScopeToRoute(record: RecordScopeDescriptor): void {
    const provider = this.providerForRecord(record);
    if (!provider) {
      return;
    }
    void this.router.navigate(['/my/chat'], {
      queryParams: recordScopeRouteQueryParams(record, provider),
      replaceUrl: true,
    });
  }

  private setActiveChatSession(
    sessionId: string | null,
    options: { seedState?: Partial<ComposerSessionState>; preferSeed?: boolean } = {},
  ): void {
    this.persistComposerState();
    this.activeSessionId.set(sessionId);
    if (sessionId) {
      this.queryService.setSessionId(sessionId);
    } else {
      this.queryService.newSession();
    }
    this.restoreComposerStateFor(sessionId, options);
  }

  private handleMissingActiveSession(missingSessionId: string): void {
    if (this.activeSessionId() !== missingSessionId) {
      return;
    }
    this.clearComposerStateForSession(missingSessionId);
    const nextSession = this.sidebarSessions().find(session => session.id !== missingSessionId) || null;
    this.setActiveChatSession(nextSession?.id || null);
    if (nextSession) {
      this.hydrateSession(nextSession.id);
    }
  }

  private composerStateKeyForSession(sessionId: string | null): string {
    return sessionId || NO_ACTIVE_SESSION_COMPOSER_KEY;
  }

  private captureComposerState(): ComposerSessionState {
    return this.sanitizeComposerState({
      queryText: this.queryText,
      selectedDocument: cloneSelectedDocument(this.selectedDocument()),
      recordScope: cloneRecordScope(this.recordScope()),
      workspaceSearchSelected: this.workspaceSearchSelected(),
      selectedTools: this.selectedTools().map(tool => ({ ...tool })),
      selectedKnowledgeEntries: this.selectedKnowledgeEntries().map(entry => ({ ...entry })),
      contextClearRequested: this.contextClearRequested(),
      answerProfile: this.answerProfile(),
      scopeClarification: cloneScopeClarification(this.scopeClarification()),
    });
  }

  private persistComposerState(): void {
    this.writeComposerState(this.currentComposerStateKey, this.captureComposerState());
  }

  private restoreComposerStateFor(
    sessionId: string | null,
    options: { seedState?: Partial<ComposerSessionState>; preferSeed?: boolean } = {},
  ): void {
    const composerStateKey = this.composerStateKeyForSession(sessionId);
    const existing = this.composerSessionStates()[composerStateKey];
    const sessionContextSeed = existing
      ? {}
      : seedComposerStateFromActiveContext(
          this.sessions().find(session => session.id === sessionId)?.activeContext || null,
          this.knowledgeEntries(),
        );
    const baseState = options.preferSeed
      ? emptyComposerSessionState(options.seedState)
      : { ...(existing || emptyComposerSessionState(sessionContextSeed)), ...(options.seedState || {}) };
    const state = this.sanitizeComposerState(baseState);
    this.currentComposerStateKey = composerStateKey;
    this.applyComposerState(state);
    this.writeComposerState(composerStateKey, state);
  }

  private applyComposerState(state: ComposerSessionState): void {
    this.queryText = state.queryText;
    this.selectedDocument.set(cloneSelectedDocument(state.selectedDocument));
    this.recordScope.set(cloneRecordScope(state.recordScope));
    this.workspaceSearchSelected.set(state.workspaceSearchSelected);
    this.selectedTools.set(state.selectedTools.map(tool => ({ ...tool })));
    this.selectedKnowledgeEntries.set(state.selectedKnowledgeEntries.map(entry => ({ ...entry })));
    this.contextClearRequested.set(state.contextClearRequested);
    this.answerProfile.set(state.answerProfile);
    this.scopeClarification.set(cloneScopeClarification(state.scopeClarification));
    this.scheduleTextareaResize(this.queryText);
  }

  private writeComposerState(composerStateKey: string, state: ComposerSessionState): void {
    this.composerSessionStates.update(states => ({ ...states, [composerStateKey]: this.sanitizeComposerState(state) }));
  }

  private patchComposerStateKey(
    composerStateKey: string,
    patch: Partial<ComposerSessionState>,
    options: { applyIfCurrent?: boolean } = {},
  ): void {
    const existing = composerStateKey === this.currentComposerStateKey
      ? this.captureComposerState()
      : (this.composerSessionStates()[composerStateKey] || emptyComposerSessionState());
    const state = this.sanitizeComposerState({ ...existing, ...patch });
    this.writeComposerState(composerStateKey, state);
    if (options.applyIfCurrent && composerStateKey === this.currentComposerStateKey) {
      this.applyComposerState(state);
    }
  }

  private clearComposerStateKey(composerStateKey: string): void {
    this.composerSessionStates.update(states => {
      if (!(composerStateKey in states)) {
        return states;
      }
      const next = { ...states };
      delete next[composerStateKey];
      return next;
    });
    if (this.currentComposerStateKey === composerStateKey) {
      this.applyComposerState(emptyComposerSessionState());
    }
  }

  private clearComposerStateForSession(sessionId: string | null): void {
    this.clearComposerStateKey(this.composerStateKeyForSession(sessionId));
  }

  private clearSubmittedComposerContext(originComposerStateKey: string, querySessionId: string): void {
    this.patchComposerStateKey(originComposerStateKey, {
      queryText: '',
      scopeClarification: null,
    });
    this.patchComposerStateKey(this.composerStateKeyForSession(querySessionId), {
      queryText: '',
      selectedTools: [],
      scopeClarification: null,
    }, { applyIfCurrent: true });
    this.resetTextareaHeight();
  }

  private sanitizeComposerState(state: ComposerSessionState): ComposerSessionState {
    return sanitizeComposerSessionState(state, {
      tools: this.tools(),
      knowledgeEntries: this.knowledgeEntries(),
      answerProfiles: this.answerProfiles.map(profile => profile.id),
    });
  }

  private shouldKeepCurrentSessionSelection(): boolean {
    return !!this.activeSessionId() || this.sessionAutoSelectionLocked || hasComposerIntent(this.captureComposerState());
  }

  activeScopeTitle(): string {
    return 'Ask AI';
  }

  activeScopeSubtitle(): string {
    return `Documents, tools, and ${this.recordPluralLabel()}`;
  }

  activePlaceholder(): string {
    return 'Ask a question, draft, compare, or analyze with context...';
  }

  setAnswerProfile(profile: AnswerProfile): void {
    this.answerProfile.set(profile);
    this.sessionAutoSelectionLocked = true;
    this.persistComposerState();
    this.queryInput()?.nativeElement?.focus();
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
    const scope = this.activeAskAiScope();
    if (scope.mode === 'document') {
      return `Using document: ${scope.document.filename}`;
    }
    if (scope.mode === 'record') {
      const provider = this.providerForRecord(scope.record);
      const label = provider?.singularLabel || scope.record.kind || 'record';
      return `Using ${label}: ${scope.record.title}`;
    }
    if (scope.mode === 'workspace') {
      return 'Searching workspace documents';
    }
    return 'Asking generally';
  }

  providerForRecord(record: RecordScopeDescriptor | null): ReturnType<typeof recordScopeProviderForKind> {
    if (!record) {
      return null;
    }
    return recordScopeProviderForScope(record.domain, record.kind);
  }

  recordTypeTitle(record: RecordScopeDescriptor): string {
    const label = this.providerForRecord(record)?.singularLabel || record.kind || 'record';
    return label.charAt(0).toUpperCase() + label.slice(1);
  }

  private withWorkspaceSearchTool(selectedSlugs: string[]): string[] {
    return Array.from(new Set([WORKSPACE_DOCUMENT_SEARCH_TOOL_SLUG, ...selectedSlugs]));
  }

  private responseModeForAnswerProfile(profile: AnswerProfile): ResponseMode {
    return this.answerProfiles.find(option => option.id === profile)?.responseMode || 'auto';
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
          this.loadKnowledgeEntries();
        }
      }
    });
  }

  private loadTools(): void {
    const user = this.authService.currentUser();
    if (!user?.business_id) return;

    this.toolService.getToolCatalog().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => this.checkForPreSelectedTool(),
      error: (err) => console.error('Tools unavailable:', this.safeErrorSummary(err))
    });
  }

  private loadKnowledgeEntries(): void {
    const user = this.authService.currentUser();
    if (!user?.business_id) return;

    this.knowledgeLoading.set(true);
    this.knowledgeLoadError.set(null);
    this.knowledgeBaseService.listEntries({
      is_active: true,
      page: 1,
      page_size: 25,
      sort_by: 'priority',
      sort_order: 'desc',
    }).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.knowledgeLoading.set(false)),
      catchError((err) => {
        this.knowledgeLoadError.set('Firm guidance is unavailable right now.');
        console.error('Knowledge guidance unavailable:', this.safeErrorSummary(err));
        return of({ items: [], total: 0, page: 1, page_size: 25 });
      })
    ).subscribe(result => {
      const entries = result.items || [];
      this.knowledgeEntries.set(entries);
      this.selectedKnowledgeEntries.update(selected => sanitizeKnowledgeEntriesForState(selected, entries));
      this.persistComposerState();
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
        this.sessionAutoSelectionLocked = true;
        this.persistComposerState();
        sessionStorage.removeItem('om_selected_tool');
        // Focus input after tool is selected
        setTimeout(() => this.queryInput()?.nativeElement?.focus(), 100);
      } catch (e) {
        sessionStorage.removeItem('om_selected_tool');
      }
    }
  }

  private loadSessions(): void {
    this.loadSessionList();
  }

  private loadSessionList(): void {
    this.sessionService.loadSessions().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (sessions) => {
        const routeRecordScope = this.recordScope();
        if (routeRecordScope) {
          this.activateRecordScopedSession(routeRecordScope, { hydrate: true });
          this.markAskAiFmp();
          setTimeout(() => this.scrollToBottom(), 50);
          return;
        }
        if (this.shouldKeepCurrentSessionSelection()) {
          this.markAskAiFmp();
          return;
        }
        if (sessions.length > 0) {
          this.setActiveChatSession(sessions[0].id);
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
          this.setActiveChatSession(null);
          this.markAskAiFmp();
        }
      },
      error: () => {
        const routeRecordScope = this.recordScope();
        if (routeRecordScope) {
          this.activateRecordScopedSession(routeRecordScope, { hydrate: true });
          this.markAskAiFmp();
          return;
        }
        this.setActiveChatSession(null);
        this.markAskAiFmp();
      }
    });
  }

  private hydrateSession(sessionId: string): void {
    this.sessionService.ensureSessionHydrated(sessionId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe();
  }

  createNewSession(): void {
    this.sessionAutoSelectionLocked = true;
    if (this.routeHasRecordScopeParams()) {
      this.clearRecordScopeRoute();
    }
    this.createWorkspaceSession();
  }

  private createWorkspaceSession(): void {
    this.sessionService.createSession('New Chat').pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (session) => {
        this.setActiveChatSession(session.id);
        this.closeSidebarOnSmallScreen();
        setTimeout(() => this.queryInput()?.nativeElement?.focus(), 100);
      },
      error: () => {
        // Fallback - create locally
        const clientSessionId = `local_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
        const newSession: ChatSession = {
          id: clientSessionId,
          title: 'New Chat',
          messages: [],
          createdAt: new Date(),
          updatedAt: new Date(),
          clientSessionId,
          isTemporary: true,
          isHydrated: true
        };
        this.sessionService.updateLocalSession(newSession);
        this.setActiveChatSession(newSession.id);
        this.closeSidebarOnSmallScreen();
        setTimeout(() => this.queryInput()?.nativeElement?.focus(), 100);
      }
    });
  }

  selectSession(sessionId: string): void {
    this.sessionAutoSelectionLocked = true;
    this.setActiveChatSession(sessionId);
    if (this.routeHasRecordScopeParams()) {
      this.clearRecordScopeRoute();
    }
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
      next: (deleted) => {
        if (!deleted) {
          this.error.set('Could not delete this chat. Please try again.');
          return;
        }
        if (this.activeSessionId() === sessionId) {
          const remaining = this.sidebarSessions();
          if (remaining.length > 0) {
            this.setActiveChatSession(remaining[0].id);
          } else {
            this.setActiveChatSession(null);
          }
        }
        this.clearComposerStateForSession(sessionId);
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
      this.sessionService.renameSession(session.id, newTitle).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: (updated) => {
          if (!updated) {
            this.error.set('Could not rename this chat. It may have been deleted in another tab.');
          }
        }
      });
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
  toggleAddContextPanel(): void {
    this.activeComposerPanel.set(this.activeComposerPanel() === 'add_context' ? null : 'add_context');
  }

  openComposerPanel(panel: Exclude<ComposerPanel, null>): void {
    if (panel === 'records' && !this.hasRecordScopeProviders()) {
      return;
    }
    this.activeComposerPanel.set(panel);
    if (panel === 'records' && !this.recordsLoaded) {
      this.loadRecordsForScope();
    }
    if (panel === 'documents') {
      this.dismissDocTip();
    }
    if (panel === 'knowledge' && this.knowledgeEntries().length === 0 && !this.knowledgeLoading()) {
      this.loadKnowledgeEntries();
    }
  }

  toggleToolPicker(): void {
    this.activeComposerPanel.set(this.showToolPicker() ? null : 'tools');
  }

  toggleDocumentPicker(): void {
    this.activeComposerPanel.set(this.showDocumentPicker() ? null : 'documents');
    if (this.showDocumentPicker()) {
      this.dismissDocTip();
    }
  }

  closeAllPopovers(): void {
    this.activeComposerPanel.set(null);
  }

  // ── Record Picker ──────────────────────────────────

  toggleScopePicker(): void {
    if (!this.hasRecordScopeProviders()) {
      return;
    }
    const nextPanel: ComposerPanel = this.showScopePicker() ? null : 'records';
    this.activeComposerPanel.set(nextPanel);
    if (nextPanel === 'records' && !this.recordsLoaded) {
      this.loadRecordsForScope();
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
    this.activeComposerPanel.set(null);
    this.sessionAutoSelectionLocked = true;
    this.activateRecordScopedSession(record, { hydrate: true, updateRoute: true, transferCurrentComposer: true });
    setTimeout(() => {
      if (!this.activeComposerPanel()) {
        this.queryInput()?.nativeElement?.focus();
      }
    }, 50);
  }

  clearRecordScope(): void {
    this.activeComposerPanel.set(null);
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

  @HostListener('window:focus')
  onWindowFocus(): void {
    this.refreshSessionsAfterReturn();
  }

  @HostListener('document:visibilitychange')
  onVisibilityChange(): void {
    if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
      this.refreshSessionsAfterReturn();
    }
  }

  private refreshSessionsAfterReturn(): void {
    const now = Date.now();
    if (now - this.lastSessionFocusRefreshAt < 5000 || !this.sessionService.shouldRefreshSessionCache(5000)) {
      return;
    }
    this.lastSessionFocusRefreshAt = now;
    this.sessionService.loadSessions({ forceRefresh: true })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ error: () => undefined });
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

  openDocumentContextPicker(): void {
    this.switchComposerPanel('documents');
  }

  openRecordContextPicker(): void {
    this.switchComposerPanel('records');
  }

  openToolContextPicker(): void {
    this.switchComposerPanel('tools');
  }

  openKnowledgeContextPicker(): void {
    this.switchComposerPanel('knowledge');
  }

  private switchComposerPanel(panel: Exclude<ComposerPanel, null>): void {
    this.activeComposerPanel.set(null);
    setTimeout(() => this.openComposerPanel(panel), 0);
  }

  selectWorkspaceSearchContext(): void {
    this.enableWorkspaceSearch();
    this.closeAllPopovers();
    this.scopeClarification.set(null);
    this.persistComposerState();
    this.queryInput()?.nativeElement?.focus();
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
      if (tool.slug === WORKSPACE_DOCUMENT_SEARCH_TOOL_SLUG && !this.selectedDocument() && !this.recordScope()) {
        this.workspaceSearchSelected.set(true);
      }
      this.error.set(null);
    }
    this.sessionAutoSelectionLocked = true;
    this.persistComposerState();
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
    this.persistComposerState();
  }

  removeSelectedTool(toolId: string): void {
    this.selectedTools.update(tools => tools.filter(t => t.tool_id !== toolId));
    this.persistComposerState();
  }

  toggleKnowledgeEntry(entry: KBEntry): void {
    const current = this.selectedKnowledgeEntries();
    if (current.some(item => item.entry_id === entry.entry_id)) {
      this.selectedKnowledgeEntries.set(current.filter(item => item.entry_id !== entry.entry_id));
      this.contextClearRequested.set(true);
      this.persistComposerState();
      return;
    }
    this.selectedKnowledgeEntries.set([...current, entry]);
    this.contextClearRequested.set(false);
    this.sessionAutoSelectionLocked = true;
    this.persistComposerState();
  }

  isKnowledgeEntrySelected(entry: KBEntry): boolean {
    return this.selectedKnowledgeEntries().some(item => item.entry_id === entry.entry_id);
  }

  clearSelectedKnowledge(): void {
    this.selectedKnowledgeEntries.set([]);
    this.contextClearRequested.set(true);
    this.persistComposerState();
  }

  removeSelectedKnowledgeEntry(entryId: string): void {
    this.selectedKnowledgeEntries.update(entries => entries.filter(entry => entry.entry_id !== entryId));
    this.contextClearRequested.set(true);
    this.persistComposerState();
  }

  knowledgeEntryKindLabel(entry: KBEntry): string {
    return String(entry.entry_type || 'guidance').replace(/[_-]+/g, ' ');
  }

  onDocumentSelected(doc: { document_id: string; filename: string }): void {
    this.selectedDocument.set(doc);
    this.clearRecordSelection({ preserveDocument: true });
    this.workspaceSearchSelected.set(false);
    this.contextClearRequested.set(false);
    this.scopeClarification.set(null);
    this.sessionAutoSelectionLocked = true;
    this.persistComposerState();
    this.dismissDocTip();
  }

  onDocumentRemoved(): void {
    this.selectedDocument.set(null);
    this.contextClearRequested.set(true);
    this.persistComposerState();
  }

  toggleWorkspaceSearch(): void {
    const next = !this.workspaceSearchSelected();
    if (next) {
      this.enableWorkspaceSearch();
      this.closeAllPopovers();
    } else {
      this.clearWorkspaceSearch();
    }
    this.queryInput()?.nativeElement?.focus();
  }

  clearWorkspaceSearch(): void {
    this.workspaceSearchSelected.set(false);
    this.contextClearRequested.set(true);
    if (!this.selectedDocument() && !this.recordScope()) {
      this.selectedTools.update(tools => tools.filter(tool => tool.slug !== WORKSPACE_DOCUMENT_SEARCH_TOOL_SLUG));
    }
    this.persistComposerState();
  }

  private enableWorkspaceSearch(): void {
    this.workspaceSearchSelected.set(true);
    this.selectedDocument.set(null);
    this.clearRecordSelection({ preserveWorkspace: true });
    this.contextClearRequested.set(false);
    this.sessionAutoSelectionLocked = true;
    this.persistComposerState();
  }

  private buildSelectedContextMutation(
    origin: AskAiSelectedContextMutation['origin'] = 'ask_ai_picker',
    expectedScopeRevision?: number,
  ): AskAiSelectedContextMutation | undefined {
    const record = this.recordScope();
    return buildOwnerChatSelectedContextMutation(
      {
        recordScope: record,
        recordDomain: record ? this.providerForRecord(record)?.domain : null,
        selectedDocument: this.selectedDocument(),
        workspaceSearchSelected: this.workspaceSearchSelected(),
        contextClearRequested: this.contextClearRequested(),
        selectedKnowledgeEntries: this.selectedKnowledgeEntries(),
      },
      origin,
      expectedScopeRevision,
    );
  }

  private expectedScopeRevisionForMutation(session: ChatSession | undefined): number | undefined {
    if (!session || session.isTemporary) {
      return undefined;
    }
    const revision = session.scopeRevision ?? session.activeContext?.revision;
    return typeof revision === 'number' && Number.isFinite(revision) ? revision : undefined;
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

  handleComposerRecommendation(recommendation: ComposerRecommendation): void {
    if (recommendation.action === 'ask_generally') {
      this.sessionAutoSelectionLocked = true;
      this.contextClearRequested.set(true);
      this.clearWorkspaceSearch();
      this.selectedDocument.set(null);
      this.selectedTools.set([]);
      this.clearRecordSelection();
      this.queryInput()?.nativeElement?.focus();
      return;
    }
    if (recommendation.action === 'search_workspace') {
      this.selectWorkspaceSearchContext();
      return;
    }
    if (recommendation.action === 'choose_document') {
      this.openDocumentContextPicker();
      return;
    }
    if (recommendation.prompt) {
      this.useSuggestedPrompt(recommendation.prompt);
    }
  }

  answerScopeClarificationGenerally(): void {
    this.scopeClarification.set(null);
    this.submitCurrentQuery({ skipScopeClarification: true });
  }

  searchWorkspaceFromClarification(): void {
    this.scopeClarification.set(null);
    this.submitCurrentQuery({ skipScopeClarification: true, forceWorkspaceSearch: true });
  }

  chooseContextFromClarification(): void {
    this.scopeClarification.set(null);
    setTimeout(() => this.openComposerPanel('add_context'), 0);
  }

  onSubmit(): void {
    this.submitCurrentQuery();
  }

  private shouldClarifyScopeBeforeSubmit(query: string): boolean {
    if (this.selectedDocument() || this.recordScope() || this.workspaceSearchSelected()) {
      return false;
    }
    if (this.cachedDocFilenames().length === 0) {
      return false;
    }
    return this.looksDocumentBacked(query);
  }

  private looksDocumentBacked(query: string): boolean {
    const normalized = query.toLowerCase().replace(/\s+/g, ' ').trim();
    if (!normalized) {
      return false;
    }
    const documentNoun = /\b(document|documents|file|files|pdf|attachment|attachments|uploaded|contract|agreement|invoice|notice|order|petition|lease|policy)\b/.test(normalized);
    const recordNoun = /\b(record|matter|project)\b/.test(normalized);
    const evidenceAction = /\b(summarize|summary|review|analy[sz]e|compare|extract|find|identify|list|check|draft|key date|key dates|clause|clauses|obligation|obligations|risk|risks|issue|issues)\b/.test(normalized);
    const scopedLanguage = /\b(my|our|this|these|selected|attached|uploaded)\b/.test(normalized);
    const asksWhatArtifactSays = /\bwhat (does|do|did) (my|our|this|the) .{0,50}\b(say|state|require|mention|include)\b/.test(normalized);
    return asksWhatArtifactSays
      || (documentNoun && (evidenceAction || scopedLanguage))
      || (recordNoun && evidenceAction && scopedLanguage);
  }

  onQueryTextChanged(value: string): void {
    this.sessionAutoSelectionLocked = true;
    this.queryText = value;
    this.clearStaleScopeClarification();
    this.persistComposerState();
    this.scheduleTextareaResize(value);
  }

  private clearStaleScopeClarification(): void {
    const clarification = this.scopeClarification();
    if (clarification && clarification.query !== this.queryText.trim()) {
      this.scopeClarification.set(null);
    }
  }

  private submitCurrentQuery(submitOptions: { skipScopeClarification?: boolean; forceWorkspaceSearch?: boolean } = {}): void {
    const originComposerStateKey = this.currentComposerStateKey;
    const trimmedQuery = this.queryText.trim();
    if (!trimmedQuery || this.isActiveSessionQuerying() || !this.hasBusinessRegistered()) return;
    if (!this.businessId()) {
      this.error.set('Your workspace is still loading. Please try again in a moment.');
      return;
    }
    if (!submitOptions.skipScopeClarification && this.shouldClarifyScopeBeforeSubmit(trimmedQuery)) {
      this.scopeClarification.set({ query: trimmedQuery, reason: 'document_intent_without_scope' });
      this.closeAllPopovers();
      return;
    }
    if (submitOptions.forceWorkspaceSearch) {
      this.enableWorkspaceSearch();
    }

    const userMessage = trimmedQuery;
    const idempotencyKey = this.queryService.generateIdempotencyKey();
    this.error.set(null);
    this.scopeClarification.set(null);

    // Ensure we have an active local shell before proceeding. The canonical
    // session id is created or confirmed by Business Service on /query.
    const currentActiveSessionId = this.activeSessionId();
    const activeSessionMissing = !!currentActiveSessionId && !this.sessions().some(session => session.id === currentActiveSessionId);
    if (!currentActiveSessionId || activeSessionMissing) {
      const pendingComposerState = this.captureComposerState();
      const now = new Date();
      const clientSessionId = `local_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      const fallbackSession: ChatSession = {
        id: clientSessionId,
        title: 'New Chat',
        messages: [],
        createdAt: now,
        updatedAt: now,
        clientSessionId,
        isTemporary: true,
        isHydrated: true,
      };
      this.sessionService.updateLocalSession(fallbackSession);
      this.setActiveChatSession(fallbackSession.id, { seedState: pendingComposerState, preferSeed: true });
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
      isLoading: true,
      idempotencyKey
    };

    this.updateSession(querySessionId, session => ({
      ...session,
      messages: [...session.messages, userMsg, loadingMsg],
      title: session.messages.length === 0 ? this.generateTitle(userMessage) : session.title,
      updatedAt: new Date()
    }), true); // moveToTop: user sent a message

    this.shouldScrollToBottom = true;

    // Build options with selected tools if tools are selected.
    const queryOptions: QueryOptions = {
      idempotency_key: idempotencyKey,
      responseMode: this.responseModeForAnswerProfile(this.answerProfile()),
    };
    const querySession = this.sessions().find(session => session.id === querySessionId);
    if (querySession?.isTemporary) {
      queryOptions.client_session_id = querySession.clientSessionId || querySession.id;
    } else {
      queryOptions.session_id = querySessionId;
    }
    if (effectiveSelectedSlugs.length > 0) {
      queryOptions.selected_tools = effectiveSelectedSlugs;
    }
    const selectedContext = this.buildSelectedContextMutation(
      'ask_ai_picker',
      this.expectedScopeRevisionForMutation(querySession),
    );
    if (selectedContext) {
      queryOptions.selected_context = selectedContext;
    }

    const retrySnapshot = this.buildRetrySnapshot(userMessage, querySessionId, idempotencyKey, queryOptions);
    // Query text, tool picks, and KB picks are frozen into queryOptions/retrySnapshot before clearing.
    this.clearSubmittedComposerContext(originComposerStateKey, querySessionId);
    const requestBusinessId = this.businessId();
    let handled = false;

    this.queryService.executeQuery(this.businessId(), userMessage, queryOptions)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          this.queryingSessionIds.update(ids => { const next = new Set(ids); next.delete(querySessionId); return next; });
        })
      )
      .subscribe({
      next: (response) => {
        handled = true;
        if (this.businessId() !== requestBusinessId) {
          return;
        }
        const normalized = this.queryService.normalizeResponse(response, {
          query: userMessage,
          selectedTools: effectiveSelectedSlugs
        });
        const responseSessionId = normalized?.sessionId || response.data?.session_id || querySessionId;
        const targetSessionId = this.reconcileQuerySessionId(querySessionId, responseSessionId, normalized?.activeContext || response.data?.active_context || null);
        // Update the specific session that initiated this query (not necessarily the active one)
        this.updateSession(targetSessionId, session => ({
          ...session,
          activeContext: normalized?.activeContext || response.data?.active_context || session.activeContext || null,
          scopeRevision: normalized?.scopeRevision ?? response.data?.scope_revision ?? session.scopeRevision,
          isTemporary: false,
          clientSessionId: undefined,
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
              traceId: normalized?.traceId,
              idempotencyKey
            } : m
          ),
          updatedAt: new Date()
        }));
        this.markSubmittedClearContextAccepted(originComposerStateKey, targetSessionId, selectedContext);
        if (this.activeSessionId() === targetSessionId) {
          this.shouldScrollToBottom = true;
        }
      },
      error: (err) => {
        handled = true;
        if (this.businessId() !== requestBusinessId) {
          return;
        }
        const normalizedError = this.queryService.normalizeError(err);
        if (this.isTerminalQuerySessionError(normalizedError)) {
          this.handleTerminalQuerySessionError(normalizedError.sessionId || querySessionId, normalizedError.message);
          return;
        }
        const targetSessionId = this.reconcileQuerySessionId(
          querySessionId,
          normalizedError.sessionId || querySessionId,
          normalizedError.activeContext || null,
        );
        this.applyRecoveredActiveContext(targetSessionId, normalizedError);
        const errorRetrySnapshot = this.retrySnapshotForError(retrySnapshot, targetSessionId, normalizedError);
        this.updateSession(targetSessionId, session => ({
          ...session,
          activeContext: normalizedError.activeContext || session.activeContext || null,
          scopeRevision: normalizedError.scopeRevision ?? normalizedError.activeContext?.revision ?? session.scopeRevision,
          isTemporary: normalizedError.sessionId ? false : session.isTemporary,
          clientSessionId: normalizedError.sessionId ? undefined : session.clientSessionId,
          messages: session.messages.map(m => m.isLoading ? {
            id: `msg_${Date.now()}_error`,
            role: 'assistant' as const,
            content: normalizedError.message,
            timestamp: new Date(),
            isError: true,
            retrySnapshot: errorRetrySnapshot,
            idempotencyKey,
            traceId: normalizedError.traceId,
          } : m),
          updatedAt: new Date()
        }));
        if (this.activeSessionId() === targetSessionId) {
          this.error.set(null);
        }
      },
      complete: () => {
        if (handled) {
          return;
        }
        const message = 'The request was cancelled before it completed.';
        this.replaceLoadingAssistantMessage(querySessionId, {
          content: message,
          isError: true,
          retrySnapshot,
          idempotencyKey,
        });
        if (this.activeSessionId() === querySessionId) {
          this.error.set(null);
        }
      }
    });
  }

  private reconcileQuerySessionId(
    previousSessionId: string,
    responseSessionId: string,
    activeContext: AskAiActiveContext | null,
  ): string {
    if (!responseSessionId || responseSessionId === previousSessionId) {
      return previousSessionId;
    }
    const previous = this.sessions().find(session => session.id === previousSessionId);
    if (!previous) {
      return responseSessionId;
    }
    const nextSession: ChatSession = {
      ...previous,
      id: responseSessionId,
      activeContext: activeContext || previous.activeContext || null,
      scopeRevision: activeContext?.revision ?? previous.scopeRevision ?? 0,
      isTemporary: false,
      clientSessionId: undefined,
    };
    const previousComposerKey = this.composerStateKeyForSession(previousSessionId);
    const nextComposerKey = this.composerStateKeyForSession(responseSessionId);
    const activeComposerState = this.currentComposerStateKey === previousComposerKey
      ? this.captureComposerState()
      : this.composerSessionStates()[previousComposerKey];
    if (activeComposerState) {
      this.composerSessionStates.update(states => {
        const next = { ...states, [nextComposerKey]: activeComposerState };
        delete next[previousComposerKey];
        return next;
      });
    }
    this.sessionService.replaceLocalSessionId(previousSessionId, nextSession);
    if (this.activeSessionId() === previousSessionId) {
      this.activeSessionId.set(responseSessionId);
      this.queryService.setSessionId(responseSessionId);
      this.currentComposerStateKey = nextComposerKey;
    }
    return responseSessionId;
  }

  private applyRecoveredActiveContext(
    sessionId: string,
    normalizedError: { activeContext?: AskAiActiveContext; scopeRevision?: number },
  ): void {
    const activeContext = normalizedError.activeContext;
    if (!activeContext) {
      return;
    }
    const seeded = seedComposerStateFromActiveContext(activeContext, this.knowledgeEntries());
    this.patchComposerStateKey(this.composerStateKeyForSession(sessionId), {
      selectedDocument: cloneSelectedDocument(seeded.selectedDocument || null),
      recordScope: cloneRecordScope(seeded.recordScope || null),
      workspaceSearchSelected: seeded.workspaceSearchSelected === true,
      selectedKnowledgeEntries: (seeded.selectedKnowledgeEntries || []).map(entry => ({ ...entry })),
      contextClearRequested: false,
      scopeClarification: null,
    }, { applyIfCurrent: true });
  }

  private isTerminalQuerySessionError(error: { code?: string }): boolean {
    return error.code === 'SESSION_NOT_FOUND' || error.code === 'SESSION_DELETED';
  }

  private handleTerminalQuerySessionError(sessionId: string, message: string): void {
    this.sessionService.evictLocalSession(sessionId);
    this.clearComposerStateForSession(sessionId);
    this.error.set(message || 'This chat no longer exists. Start a new chat to continue.');
  }

  private retrySnapshotForError(
    snapshot: QueryRetrySnapshot,
    sessionId: string,
    normalizedError: { scopeRevision?: number },
  ): QueryRetrySnapshot {
    const selectedContext = snapshot.selectedContext
      ? {
          ...snapshot.selectedContext,
          ...(normalizedError.scopeRevision !== undefined ? { expected_scope_revision: normalizedError.scopeRevision } : {}),
        }
      : undefined;
    return {
      ...snapshot,
      sessionId,
      ...(selectedContext ? { selectedContext } : {}),
    };
  }

  private markSubmittedClearContextAccepted(
    originComposerStateKey: string,
    sessionId: string,
    selectedContext: AskAiSelectedContextMutation | undefined,
  ): void {
    if (!shouldResetContextClearRequestAfterSubmit(selectedContext)) {
      return;
    }
    this.patchComposerStateKey(originComposerStateKey, { contextClearRequested: false });
    this.patchComposerStateKey(this.composerStateKeyForSession(sessionId), {
      contextClearRequested: false,
    }, { applyIfCurrent: true });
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
      selected_tools: snapshot.selectedTools,
      selected_context: snapshot.selectedContext,
      responseMode: snapshot.responseMode,
      session_id: snapshot.sessionId,
      idempotency_key: snapshot.idempotencyKey,
    };
    const retryPerfSuffix = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const retryStartMark = `ask_ai.retry.start.${retryPerfSuffix}`;
    const retryEndMark = `ask_ai.retry.end.${retryPerfSuffix}`;
    this.markPerf(retryStartMark);
    const requestBusinessId = this.businessId();
    let handled = false;

    this.queryService.executeQuery(this.businessId(), snapshot.query, options)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          this.queryingSessionIds.update(ids => { const next = new Set(ids); next.delete(sessionId); return next; });
        })
      )
      .subscribe({
        next: (response) => {
          handled = true;
          if (this.businessId() !== requestBusinessId) {
            return;
          }
          this.markPerf(retryEndMark);
          this.measurePerf('ask_ai.retry.duration', retryStartMark, retryEndMark);
          const normalized = this.queryService.normalizeResponse(response, {
            query: snapshot.query,
            selectedTools: snapshot.selectedTools
          });
          const responseSessionId = normalized?.sessionId || response.data?.session_id || sessionId;
          const targetSessionId = this.reconcileQuerySessionId(
            sessionId,
            responseSessionId,
            normalized?.activeContext || response.data?.active_context || null,
          );
          this.updateSession(targetSessionId, session => ({
            ...session,
            activeContext: normalized?.activeContext || response.data?.active_context || session.activeContext || null,
            scopeRevision: normalized?.scopeRevision ?? response.data?.scope_revision ?? session.scopeRevision,
            isTemporary: false,
            clientSessionId: undefined,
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
          this.markSubmittedClearContextAccepted(
            this.composerStateKeyForSession(targetSessionId),
            targetSessionId,
            snapshot.selectedContext,
          );
          if (this.activeSessionId() === targetSessionId) {
            this.shouldScrollToBottom = true;
          }
        },
        error: (err) => {
          handled = true;
          if (this.businessId() !== requestBusinessId) {
            return;
          }
          this.markPerf(retryEndMark);
          this.measurePerf('ask_ai.retry.duration', retryStartMark, retryEndMark);
          const normalizedError = this.queryService.normalizeError(err);
          if (this.isTerminalQuerySessionError(normalizedError)) {
            this.handleTerminalQuerySessionError(normalizedError.sessionId || sessionId, normalizedError.message);
            return;
          }
          const targetSessionId = this.reconcileQuerySessionId(
            sessionId,
            normalizedError.sessionId || sessionId,
            normalizedError.activeContext || null,
          );
          this.applyRecoveredActiveContext(targetSessionId, normalizedError);
          const errorRetrySnapshot = this.retrySnapshotForError(snapshot, targetSessionId, normalizedError);
          this.updateSession(targetSessionId, session => ({
            ...session,
            activeContext: normalizedError.activeContext || session.activeContext || null,
            scopeRevision: normalizedError.scopeRevision ?? normalizedError.activeContext?.revision ?? session.scopeRevision,
            isTemporary: normalizedError.sessionId ? false : session.isTemporary,
            clientSessionId: normalizedError.sessionId ? undefined : session.clientSessionId,
            messages: session.messages.map(m =>
              m.id === message.id ? {
                ...m,
                content: normalizedError.message,
                timestamp: new Date(),
                isLoading: false,
                isError: true,
                retrySnapshot: errorRetrySnapshot,
                traceId: normalizedError.traceId,
              } : m
            ),
            updatedAt: new Date()
          }));
          if (this.activeSessionId() === targetSessionId) {
            this.error.set(null);
          }
        },
        complete: () => {
          if (handled) {
            return;
          }
          this.markPerf(retryEndMark);
          this.measurePerf('ask_ai.retry.duration', retryStartMark, retryEndMark);
          const messageText = 'The retry was cancelled before it completed.';
          this.updateSession(sessionId, session => ({
            ...session,
            messages: session.messages.map(m =>
              m.id === message.id ? {
                ...m,
                content: messageText,
                timestamp: new Date(),
                isLoading: false,
                isError: true,
                retrySnapshot: snapshot,
              } : m
            ),
            updatedAt: new Date()
          }));
          if (this.activeSessionId() === sessionId) {
            this.error.set(null);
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
    this.resizeTextareaToContent(event.target as HTMLTextAreaElement | null);
  }

  private scheduleTextareaResize(expectedQueryText = this.queryText): void {
    if (this.textareaResizeTimer) {
      clearTimeout(this.textareaResizeTimer);
    }
    this.textareaResizeTimer = setTimeout(() => {
      this.textareaResizeTimer = null;
      if (this.queryText !== expectedQueryText) return;
      this.resizeTextareaToContent(this.queryInput()?.nativeElement as HTMLTextAreaElement | undefined);
    }, 0);
  }

  private resizeTextareaToContent(textarea: HTMLTextAreaElement | null | undefined): void {
    if (!textarea) return;
    textarea.style.height = 'auto';
    if (textarea.value.trim()) {
      textarea.style.height = `${textarea.scrollHeight}px`;
    }
  }

  private resetTextareaHeight(): void {
    if (this.textareaResizeTimer) {
      clearTimeout(this.textareaResizeTimer);
      this.textareaResizeTimer = null;
    }
    const el = this.queryInput()?.nativeElement;
    if (el) {
      el.style.height = 'auto';
    }
  }

  useSuggestedPrompt(prompt: string): void {
    this.onQueryTextChanged(prompt);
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
      selectedTools: [...(options.selected_tools || [])],
      selectedToolSideEffects: (options.selected_tools || []).length > 0
        ? this.selectedTools().map(tool => tool.sideEffect || 'external_write')
        : [],
      selectedContext: options.selected_context ? { ...options.selected_context } : undefined,
      responseMode: options.responseMode,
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

  private replaceLoadingAssistantMessage(
    sessionId: string,
    replacement: {
      content: string;
      isError?: boolean;
      retrySnapshot?: QueryRetrySnapshot;
      idempotencyKey?: string;
      traceId?: string;
    },
  ): void {
    this.updateSession(sessionId, session => ({
      ...session,
      messages: session.messages.map(message => message.isLoading ? {
        id: `msg_${Date.now()}_${replacement.isError ? 'error' : 'response'}`,
        role: 'assistant' as const,
        content: replacement.content,
        timestamp: new Date(),
        isError: replacement.isError,
        retrySnapshot: replacement.retrySnapshot,
        idempotencyKey: replacement.idempotencyKey,
        traceId: replacement.traceId,
      } : message),
      updatedAt: new Date(),
    }));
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
      const provider = recordScopeProviderForScope(
        String(recordScope['domain'] || ''),
        String(recordScope['kind'] || ''),
      );
      return provider?.responseCoverageLabel(recordScope) || this.genericRecordCoverageLabel(recordScope);
    }
    return null;
  }

  getAnswerBasisLabel(message: ChatMessage): string | null {
    const basis = String(message.contextStrategy?.actual?.answer_basis || '').trim();
    const hasRecordScope = Boolean(message.structuredData?.['record_scope']);
    if (hasRecordScope && [
      'selected_record_documents',
      'selected_record_context',
      'selected_record_mixed',
      'no_record_context',
    ].includes(basis)) {
      return null;
    }
    switch (basis) {
      case 'model':
        return 'Answered without searching your documents';
      case 'selected_document':
        return 'Answered from selected document';
      case 'selected_record_documents':
        return 'Answered from selected record documents';
      case 'selected_record_context':
        return 'Answered from selected record context';
      case 'selected_record_mixed':
        return 'Answered from selected record and linked documents';
      case 'workspace_documents':
        return 'Searched workspace documents';
      case 'external_or_tool':
        return 'Used tools or external research';
      case 'no_record_context':
        return 'No usable context in this record';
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
    const skippedDocuments = Number(scopeData['skipped_unready_document_count'] || 0);
    const sourceTypes = Array.isArray(scopeData['source_types'])
      ? new Set(scopeData['source_types'].map(item => String(item || '').trim()).filter(Boolean))
      : new Set<string>();
    if (linkedDocuments === 0 && skippedDocuments > 0 && sourceTypes.has('record_documents')) {
      return 'Linked documents are still processing';
    }
    const labels: string[] = [];
    if (sourceTypes.has('record_details')) {
      labels.push('record details');
    }
    if (sourceTypes.has('record_events')) {
      labels.push('record timeline');
    }
    if (sourceTypes.has('record_actions')) {
      labels.push('record actions');
    }
    if (linkedDocuments > 0 || sourceTypes.has('record_documents')) {
      labels.push(linkedDocuments === 1 ? '1 linked document' : 'linked documents');
    }
    if (!labels.length) {
      return 'No usable context in this record';
    }
    return `Answered from ${this.joinRecordCoverageLabels(labels)}`;
  }

  private joinRecordCoverageLabels(labels: string[]): string {
    if (labels.length <= 1) {
      return labels[0] || '';
    }
    if (labels.length === 2) {
      return `${labels[0]} and ${labels[1]}`;
    }
    return `${labels.slice(0, -1).join(', ')}, and ${labels[labels.length - 1]}`;
  }

  private safeErrorSummary(error: unknown): string {
    const status = (error as { status?: unknown } | null)?.status;
    return status ? `status ${status}` : 'request failed';
  }

  hasLaterAssistantSuccess(message: ChatMessage): boolean {
    if (!message.isError) return false;
    const currentMessages = this.messages();
    const messageIndex = currentMessages.findIndex(m => m.id === message.id);
    if (messageIndex < 0) return false;
    const idempotencyKey = message.idempotencyKey;
    return currentMessages.slice(messageIndex + 1).some(m =>
      m.role === 'assistant'
      && !m.isError
      && !m.isLoading
      && !!m.content?.trim()
      && (!idempotencyKey || m.idempotencyKey === idempotencyKey)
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
    const locator = String(source.locator || '').trim();
    if (!locator || this.isTechnicalSourceLocator(locator)) {
      return label;
    }
    return `${label} - ${locator}`;
  }

  private isTechnicalSourceLocator(locator: string): boolean {
    return /^[a-f0-9-]{24,}$/i.test(locator)
      || /^(chunk|doc|document|source|run|job|snapshot)[_:]/i.test(locator);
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
