/**
 * Owner Dashboard Component
 *
 * The "attention layer" — surfaces things that need the user's attention NOW.
 * - Notifications & alerts (deadlines, processing complete, tool request updates)
 * - Account health (plan, usage vitals)
 * - Activity feed (recent actions across the platform)
 * - Platform announcements
 *
 * This component does NOT show work data (projects, documents, tools).
 * That lives in My Business (/my/business).
 */

import { ChangeDetectionStrategy, Component, DestroyRef, inject, computed, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '@core/services/auth.service';
import { BusinessService } from '@core/services/business.service';
import { DashboardPrefetchService } from '@core/services/dashboard-prefetch.service';
import { DomainCatalogService } from '@core/services/domain-catalog.service';
import { ChatSession, SessionService } from '@core/services/session.service';
import { isMainAskAiSession } from '@core/services/chat-session-surface';
import { SubscriptionService } from '@core/services/subscription.service';
import { Business } from '@core/models/business.model';
import { UsageLimit } from '@core/models/subscription.model';
import { recordScopeProviderForScope } from '../../../verticals/vertical-manifest';

/** A notification/alert item surfaced on the dashboard */
export interface DashboardAlert {
  id: string;
  type: 'deadline' | 'info' | 'success' | 'warning';
  title: string;
  message: string;
  actionLabel?: string;
  actionRoute?: string;
  timestamp: string;
  icon: string;
}

/** An activity feed entry */
export interface ActivityItem {
  id: string;
  type: 'query' | 'upload' | 'tool' | 'project';
  title: string;
  subtitle: string;
  timestamp: string;
  icon: string;
  route?: string;
}

interface UsageStats {
  queriesLabel: string;
  queryLimitLabel: string;
  storage: string;
  storageLimit: string;
  documentsCount: number;
}

interface DashboardQuickAction {
  label: string;
  description: string;
  route: string;
  icon: string;
  tone: 'emerald' | 'blue' | 'slate';
}

const PLAN_LABELS: Record<string, string> = {
  free: 'Free',
  starter: 'Starter',
  professional: 'Professional',
  chambers: 'Chambers',
  enterprise: 'Enterprise',
};

@Component({
  selector: 'app-owner-dashboard',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './owner-dashboard.component.html',
  styleUrls: ['./owner-dashboard.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class OwnerDashboardComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly businessService = inject(BusinessService);
  private readonly dashboardPrefetchService = inject(DashboardPrefetchService);
  private readonly domainCatalog = inject(DomainCatalogService);
  private readonly sessionService = inject(SessionService);
  private readonly subscriptionService = inject(SubscriptionService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly router = inject(Router);

  // State
  business = signal<Business | null>(null);
  isLoading = signal(true);
  readonly subscriptionSnapshot = this.subscriptionService.snapshot;

  // Usage vitals
  usageStats = signal<UsageStats>({
    queriesLabel: 'Included',
    queryLimitLabel: 'plan',
    storage: '0 KB',
    storageLimit: 'Plan',
    documentsCount: 0,
  });

  // Alerts & notifications (will come from API in future)
  alerts = signal<DashboardAlert[]>([]);
  attentionLoadFailed = signal(false);

  // Activity feed (will come from API in future)
  activities = signal<ActivityItem[]>([]);

  // Computed
  hasBusiness = computed(() => !!this.business());

  firstName = computed(() => {
    const name = this.authService.currentUser()?.name || 'User';
    return name.split(' ')[0];
  });

  greeting = computed(() => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  });

  businessName = computed(() => this.business()?.business_name || '');

  businessCategory = computed(() => {
    const biz = this.business();
    if (!biz) return '';
    if (biz.subdomain) return this.domainCatalog.subdomainName(biz.domain, biz.subdomain);
    if (biz.domain) return this.domainCatalog.domainName(biz.domain);
    return '';
  });

  domainIcon = computed(() => {
    const biz = this.business();
    if (!biz) return '🏢';
    return this.domainCatalog.domainIcon(biz.domain);
  });

  planLabel = computed(() => {
    const plan = this.subscriptionSnapshot()?.plan || this.business()?.plan;
    if (plan && PLAN_LABELS[plan]) return PLAN_LABELS[plan];
    if (plan === 'pro') return 'Pro';
    if (plan === 'starter') return 'Starter';
    if (plan === 'growth') return 'Growth';
    return 'Free';
  });

  queryLimit = computed(() => this.subscriptionSnapshot()?.entitlements?.['ai_actions'] ?? null);
  queryUsagePercent = computed(() => this.usagePercent(this.queryLimit()));
  queryUsageText = computed(() => this.usageText(this.queryLimit(), 'Included'));
  queryResetText = computed(() => this.queryLimit()?.reset_label || 'Plan access');
  storageLimit = computed(() => this.subscriptionSnapshot()?.entitlements?.['storage_bytes'] ?? null);
  storageUsageText = computed(() => {
    const limit = this.storageLimit();
    if (!limit) return { used: this.usageStats().storage, limit: this.usageStats().storageLimit };
    return { used: this.formatBytes(limit.used), limit: this.formatBytes(limit.limit) };
  });
  documentsCount = computed(() => this.subscriptionSnapshot()?.entitlements?.['documents']?.used ?? this.usageStats().documentsCount);

  hasAlerts = computed(() => this.alerts().length > 0);
  hasActivities = computed(() => this.activities().length > 0);
  primaryAlert = computed(() => this.alerts()[0] || null);
  secondaryAlerts = computed(() => this.alerts().slice(1, 4));
  attentionSummary = computed(() => {
    const count = this.alerts().length;
    if (count === 0) return 'No items to review';
    if (count === 1) return '1 item to review';
    return `${count} items to review`;
  });
  resumeSession = computed(() => (
    this.sessionService.sessions()
      .filter(session => isMainAskAiSession(session.surface, session.documentId))
      .find(session => !!session.activeContext && !session.isTemporary) || null
  ));

  readonly quickActions: DashboardQuickAction[] = [
    {
      label: 'Ask AI',
      description: 'Continue research, drafting, and analysis',
      route: '/my/chat',
      icon: '💬',
      tone: 'emerald',
    },
    {
      label: 'Upload document',
      description: 'Add files for workspace and AI context',
      route: '/my/business/documents',
      icon: '📄',
      tone: 'blue',
    },
    {
      label: 'My Business',
      description: 'Open projects, documents, tools, and insights',
      route: '/my/business',
      icon: '🏢',
      tone: 'slate',
    },
    {
      label: 'Plan & Usage',
      description: 'Check limits before the next task',
      route: '/my/business/subscription',
      icon: '📊',
      tone: 'slate',
    },
  ];

  // Benefits for no-business state
  benefits = [
    { icon: '⚡', title: 'Instant Access', description: 'Start using AI tools immediately after registration.', bgColor: 'bg-yellow-100' },
    { icon: '🎯', title: 'Context-Aware Tools', description: 'Tools tailored to your business context and data.', bgColor: 'bg-blue-100' },
    { icon: '📈', title: 'Scale Your Work', description: 'Save time on research and focus on what matters.', bgColor: 'bg-green-100' }
  ];

  ngOnInit(): void {
    this.destroyRef.onDestroy(() => this.dashboardPrefetchService.cancelPrefetch());
    this.loadDashboardData();
  }

  private loadDashboardData(): void {
    this.isLoading.set(true);

    const user = this.authService.currentUser();
    if (!user?.business_id) {
      this.business.set(null);
      this.isLoading.set(false);
      return;
    }

    this.businessService.getMyBusiness().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (business) => {
        if (business) {
          this.business.set(business);
          if (business.business_id) {
            this.authService.updateUserBusiness(business.business_id);
          }
          this.loadUsageStats();
          this.loadAlerts();
          this.loadActivities();
          this.dashboardPrefetchService.schedulePrefetch();
        }
        this.isLoading.set(false);
      },
      error: () => {
        this.business.set(null);
        this.isLoading.set(false);
      }
    });
  }

  private loadUsageStats(): void {
    this.businessService.getStorageUsage().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (usage) => {
        const storageMB = usage.storage_used_bytes / (1024 * 1024);
        this.usageStats.set({
          queriesLabel: 'Included',
          queryLimitLabel: 'plan',
          storage: storageMB < 1
            ? (usage.storage_used_bytes / 1024).toFixed(1) + ' KB'
            : storageMB.toFixed(1) + ' MB',
          storageLimit: 'Plan',
          documentsCount: usage.documents_count,
        });
      },
      error: () => {}
    });

    this.subscriptionService.loadSnapshot().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      error: () => {}
    });
  }

  private usagePercent(limit: UsageLimit | null): number {
    if (!limit || limit.limit === -1) return 100;
    if (limit.limit <= 0) return limit.used > 0 ? 100 : 0;
    return Math.min(Math.round((limit.used / limit.limit) * 100), 100);
  }

  private usageText(limit: UsageLimit | null, fallback: string): { used: string; limit: string } {
    if (!limit) return { used: fallback, limit: 'plan' };
    if (limit.limit === -1) return { used: String(limit.used), limit: 'Unlimited' };
    return { used: String(limit.used), limit: String(limit.limit) };
  }

  private formatBytes(bytes: number): string {
    if (bytes >= 1024 * 1024 * 1024) {
      return `${this.formatCompactNumber(bytes / (1024 * 1024 * 1024))} GB`;
    }
    if (bytes >= 1024 * 1024) {
      return `${this.formatCompactNumber(bytes / (1024 * 1024))} MB`;
    }
    if (bytes >= 1024) {
      return `${this.formatCompactNumber(bytes / 1024)} KB`;
    }
    return `${bytes} B`;
  }

  private formatCompactNumber(value: number): string {
    return value >= 10 ? value.toFixed(0) : value.toFixed(1).replace(/\.0$/, '');
  }

  private loadAlerts(): void {
    this.businessService.getDashboardAttention(5).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: alerts => {
        this.attentionLoadFailed.set(false);
        this.alerts.set(alerts);
      },
      error: () => {
        this.attentionLoadFailed.set(true);
        this.alerts.set([]);
      }
    });
  }

  /**
   * Load recent activity feed.
   * Empty until wired to a real activity/audit API.
   */
  private loadActivities(): void {
    this.sessionService.loadSessions().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (sessions) => {
        const recentChats = sessions.slice(0, 3).map(session => ({
          id: session.id,
          type: 'query' as const,
          title: session.title || 'Ask AI conversation',
          subtitle: session.lastMessagePreview || `${session.messageCount || session.messages.length || 0} messages`,
          timestamp: this.formatRelativeDate(session.updatedAt),
          icon: '💬',
          route: '/my/chat',
        }));
        this.activities.set(recentChats);
      },
      error: () => this.activities.set([])
    });
  }

  private formatRelativeDate(date: Date): string {
    const diffMs = Date.now() - date.getTime();
    const diffMinutes = Math.max(0, Math.round(diffMs / 60_000));
    if (diffMinutes < 1) return 'Just now';
    if (diffMinutes < 60) return `${diffMinutes}m ago`;
    const diffHours = Math.round(diffMinutes / 60);
    if (diffHours < 24) return `${diffHours}h ago`;
    const diffDays = Math.round(diffHours / 24);
    return `${diffDays}d ago`;
  }

  dismissAlert(alertId: string): void {
    this.alerts.update(alerts => alerts.filter(a => a.id !== alertId));
  }

  openAttentionRoute(route: string, event: MouseEvent): void {
    event.preventDefault();
    void this.router.navigateByUrl(route);
  }

  getAlertTextClass(type: string): string {
    void type;
    return 'text-slate-600';
  }

  getAttentionAccentClass(type: string): string {
    void type;
    return 'bg-slate-300';
  }

  getQuickActionClass(tone: DashboardQuickAction['tone']): string {
    switch (tone) {
      case 'emerald': return 'hover:border-emerald-200 hover:bg-emerald-50/70';
      case 'blue': return 'hover:border-blue-200 hover:bg-blue-50/70';
      default: return 'hover:border-slate-300 hover:bg-slate-50';
    }
  }

  resumeSessionContextLabel(session: ChatSession): string {
    const context = session.activeContext;
    if (!context) return session.lastMessagePreview || 'Open the last Ask AI thread.';
    if (context.mode === 'record' && context.record) {
      const provider = recordScopeProviderForScope(context.record.domain || '', context.record.kind || '');
      const label = provider?.singularLabel || context.record.kind || 'record';
      return `Last context: ${label} - ${context.record.label || context.record.id}`;
    }
    if (context.mode === 'documents' && context.documents?.labels?.length) {
      return `Last context: ${context.documents.labels[0]}`;
    }
    if (context.mode === 'documents' && context.documents?.ids?.length) {
      return `${context.documents.ids.length} document${context.documents.ids.length === 1 ? '' : 's'} selected`;
    }
    if (context.mode === 'workspace') {
      return 'Last context: workspace search';
    }
    return session.lastMessagePreview || 'Open the last Ask AI thread.';
  }

  resumeSessionQueryParams(session: ChatSession): Record<string, string | number> | null {
    const record = session.activeContext?.record;
    if (!record) return null;
    const provider = recordScopeProviderForScope(record.domain || '', record.kind || '');
    if (!provider) return null;
    return {
      [provider.routeParams.id]: record.id,
      [provider.routeParams.title]: record.label || record.id,
      [provider.routeParams.linkedDocumentCount]: record.linked_document_count ?? record.record_document_ids?.length ?? 0,
    };
  }
}
