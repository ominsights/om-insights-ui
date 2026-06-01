/**
 * Business Workspace Component
 * The operational command center layout with a left sidebar navigation
 * and a router-outlet for child views.
 */

import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, HostListener, OnInit, ViewChild, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '@core/services/auth.service';
import { BusinessService } from '@core/services/business.service';
import { DomainCatalogService } from '@core/services/domain-catalog.service';
import { workspaceVerticalNavForDomain, type WorkspaceVerticalNavSection } from '../../../verticals/vertical-manifest';

export type WorkspaceSidebarSectionId = 'workspace' | 'documents' | 'tools' | 'insights' | WorkspaceVerticalNavSection;

export interface WorkspaceSidebarItem {
  id: string;
  path: string;
  label: string;
  icon: string;
  badge?: string;
  exact: boolean;
  section: WorkspaceSidebarSectionId;
  sectionLabel?: string;
}

interface WorkspaceSidebarSectionGroup {
  id: WorkspaceSidebarSectionId;
  label: string;
  items: WorkspaceSidebarItem[];
}

function getSidebarItems(verticalItems: WorkspaceSidebarItem[] = []): WorkspaceSidebarItem[] {
  const docLabel = 'Documents';
  const kbLabel = 'Knowledge Base';

  const items: WorkspaceSidebarItem[] = [
    { id: 'overview', path: '/my/business', label: 'Overview', icon: 'layout-grid', exact: true, section: 'workspace' },
    { id: 'projects', path: '/my/business/projects', label: 'Projects', icon: 'folder-open', exact: false, section: 'workspace' },
    { id: 'tools', path: '/my/business/tools', label: 'AI Tools', icon: 'zap', exact: false, section: 'tools' },
    { id: 'workflows', path: '/my/business/workflows', label: 'Workflows', icon: 'git-branch', badge: 'Soon', exact: false, section: 'tools' },
    { id: 'agents', path: '/my/business/agents', label: 'AI Agents', icon: 'bot', badge: 'Soon', exact: false, section: 'tools' },
    { id: 'tool-requests', path: '/my/business/tool-requests', label: 'Tool Requests', icon: 'message-square-plus', exact: false, section: 'tools' },
    { id: 'documents', path: '/my/business/documents', label: docLabel, icon: 'file-text', exact: false, section: 'documents' },
    { id: 'knowledge', path: '/my/business/knowledge', label: kbLabel, icon: 'book-open', exact: false, section: 'documents' },
    { id: 'subscription', path: '/my/business/subscription', label: 'Plan & Usage', icon: 'settings', exact: false, section: 'insights' },
  ];

  return [
    ...items.slice(0, 2),
    ...verticalItems,
    ...items.slice(2),
  ];
}

function sectionLabelFor(item: WorkspaceSidebarItem): string {
  if (item.sectionLabel) return item.sectionLabel;
  switch (item.section) {
    case 'workspace': return 'Workspace';
    case 'documents': return 'Document Management';
    case 'tools': return 'AI & Tools';
    case 'insights': return 'Insights';
    default: return 'Practice Management';
  }
}

function sectionRank(section: WorkspaceSidebarSectionId): number {
  if (section === 'workspace') return 0;
  if (section.startsWith('vertical.')) return 10;
  if (section === 'documents') return 20;
  if (section === 'tools') return 30;
  return 40;
}

function groupSidebarItems(items: WorkspaceSidebarItem[]): WorkspaceSidebarSectionGroup[] {
  const groups = new Map<WorkspaceSidebarSectionId, WorkspaceSidebarSectionGroup>();

  for (const item of items) {
    const group = groups.get(item.section);
    if (group) {
      group.items.push(item);
    } else {
      groups.set(item.section, {
        id: item.section,
        label: sectionLabelFor(item),
        items: [item],
      });
    }
  }

  return Array.from(groups.values()).sort((a, b) => sectionRank(a.id) - sectionRank(b.id));
}

// SVG icon paths — each icon needs the FULL set of path data
// Using multi-path strings separated by 'M' (SVG standard)
const ICON_PATHS: Record<string, string[]> = {
  'layout-grid': [
    'M3 3h7v7H3z', 'M14 3h7v7h-7z', 'M14 14h7v7h-7z', 'M3 14h7v7H3z'
  ],
  'folder-open': [
    'M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z'
  ],
  'file-text': [
    'M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z',
    'M14 2v6h6',
    'M16 13H8', 'M16 17H8', 'M10 9H8'
  ],
  'briefcase': [
    'M10 6V5a2 2 0 012-2h0a2 2 0 012 2v1',
    'M3 8a2 2 0 012-2h14a2 2 0 012 2v10a2 2 0 01-2 2H5a2 2 0 01-2-2z',
    'M3 13h18',
    'M9 13v2h6v-2'
  ],
  'zap': [
    'M13 2L3 14h9l-1 8 10-12h-9l1-8z'
  ],
  'git-branch': [
    'M6 3v12', 'M18 9a3 3 0 100-6 3 3 0 000 6z',
    'M6 21a3 3 0 100-6 3 3 0 000 6z', 'M18 9a9 9 0 01-9 9'
  ],
  'bot': [
    'M12 8V4H8',
    'M5 11h14a1 1 0 011 1v4a1 1 0 01-1 1H5a1 1 0 01-1-1v-4a1 1 0 011-1z',
    'M8 14v.01', 'M16 14v.01',
    'M9 18v2', 'M15 18v2'
  ],
  'message-square-plus': [
    'M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z',
    'M12 7v6', 'M9 10h6'
  ],
  'book-open': [
    'M2 3h6a4 4 0 014 4v14a3 3 0 00-3-3H2z',
    'M22 3h-6a4 4 0 00-4 4v14a3 3 0 013-3h7z'
  ],
  'settings': [
    'M12 15a3 3 0 100-6 3 3 0 000 6z',
    'M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83 0 2 2 0 010-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 112.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z'
  ],
};

@Component({
  selector: 'app-business-workspace',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './business-workspace.component.html',
  styleUrls: ['./business-workspace.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class BusinessWorkspaceComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly businessService = inject(BusinessService);
  private readonly domainCatalog = inject(DomainCatalogService);
  private readonly destroyRef = inject(DestroyRef);

  @ViewChild('workspaceSidebar') private workspaceSidebar?: ElementRef<HTMLElement>;

  readonly sidebarCollapsed = signal(false);
  readonly mobileSidebarOpen = signal(false);
  readonly expandedSections = signal<Record<string, boolean>>({});
  readonly workspaceLoadError = signal<string | null>(null);

  readonly business = this.businessService.currentBusiness;

  readonly businessName = computed(() => this.business()?.business_name || 'My Business');
  readonly businessSubdomain = computed(() => {
    const biz = this.business();
    if (!biz) return '';
    return this.domainCatalog.subdomainName(biz.domain, biz.subdomain);
  });
  readonly domainIcon = computed(() => {
    const biz = this.business();
    if (!biz) return '🏢';
    return this.domainCatalog.domainIcon(biz.domain);
  });

  readonly verticalSidebarItems = computed(() =>
    workspaceVerticalNavForDomain(this.business()?.domain).map(item => ({
      id: item.id,
      path: item.path,
      label: item.label,
      icon: item.icon,
      badge: item.badge,
      exact: item.exact,
      section: item.section,
      sectionLabel: item.sectionLabel,
    }))
  );
  readonly sidebarItems = computed(() => getSidebarItems(this.verticalSidebarItems()));
  readonly navSections = computed(() => groupSidebarItems(this.sidebarItems()));

  getIconPaths(icon: string): string[] {
    return ICON_PATHS[icon] || [];
  }

  ngOnInit(): void {
    if (!this.authService.isAuthenticated()) {
      return;
    }
    this.businessService.getMyBusiness().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => this.workspaceLoadError.set(null),
      error: error => this.workspaceLoadError.set(this.workspaceLoadErrorMessage(error)),
    });
  }

  toggleSidebar(): void { this.sidebarCollapsed.update(v => !v); }
  toggleMobileSidebar(): void {
    const willOpen = !this.mobileSidebarOpen();
    this.mobileSidebarOpen.set(willOpen);
    if (willOpen) {
      requestAnimationFrame(() => this.workspaceSidebar?.nativeElement.scrollTo({ top: 0 }));
    }
  }
  closeMobileSidebar(): void { this.mobileSidebarOpen.set(false); }
  onNavClick(): void { this.mobileSidebarOpen.set(false); }

  retryWorkspaceLoad(): void {
    if (!this.authService.isAuthenticated()) {
      return;
    }
    this.workspaceLoadError.set(null);
    this.businessService.getMyBusiness({ forceRefresh: true }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => this.workspaceLoadError.set(null),
      error: error => this.workspaceLoadError.set(this.workspaceLoadErrorMessage(error)),
    });
  }

  isSectionExpanded(sectionId: WorkspaceSidebarSectionId): boolean {
    return this.expandedSections()[sectionId] !== false;
  }

  toggleSection(sectionId: WorkspaceSidebarSectionId): void {
    this.expandedSections.update(current => ({
      ...current,
      [sectionId]: current[sectionId] === false,
    }));
  }

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    this.closeMobileSidebar();
  }

  private workspaceLoadErrorMessage(error: unknown): string {
    const status = error && typeof error === 'object' && 'status' in error
      ? Number((error as { status?: unknown }).status)
      : undefined;

    if (status === 0) {
      return 'Workspace is temporarily unavailable. Keep this page open and retry once the connection is restored.';
    }
    return 'Workspace details could not be refreshed. Retry before making changes.';
  }
}
