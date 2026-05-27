/**
 * Workspace Overview Component
 *
 * The operational landing page inside My Business.
 * Shows work-level data: recent projects, document activity, quick workspace actions.
 *
 * This does NOT show account/usage vitals — that's the Dashboard's job.
 */

import { Component, DestroyRef, inject, signal, computed, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { BusinessService } from '@core/services/business.service';
import { AuthService } from '@core/services/auth.service';
import { ToolService } from '@core/services/tool.service';
import { DomainCatalogService } from '@core/services/domain-catalog.service';
import { Business, Project } from '@core/models/business.model';

@Component({
  selector: 'app-workspace-overview',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './workspace-overview.component.html',
  styleUrls: ['./workspace-overview.component.scss']
})
export class WorkspaceOverviewComponent implements OnInit {
  private readonly businessService = inject(BusinessService);
  private readonly authService = inject(AuthService);
  private readonly toolService = inject(ToolService);
  private readonly domainCatalog = inject(DomainCatalogService);
  private readonly destroyRef = inject(DestroyRef);

  business = signal<Business | null>(null);
  isLoading = signal(true);
  projects = signal<Project[]>([]);
  documentCount = signal(0);

  firstName = computed(() => {
    const name = this.authService.currentUser()?.name || 'User';
    return name.split(' ')[0];
  });

  businessName = computed(() => this.business()?.business_name || 'My Business');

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

  recentProjects = computed(() => this.projects().slice(0, 4));
  totalProjects = computed(() => this.projects().length);
  totalDocuments = computed(() => this.documentCount());
  totalTools = computed(() => this.toolService.tools().filter(t => t.available).length);

  // Recent documents across all projects (flattened, sorted by upload date)
  recentDocuments = computed(() => {
    const docs: { id: string; name: string; projectName: string }[] = [];
    for (const p of this.projects()) {
      for (const d of p.documents.slice(0, 3)) {
        docs.push({ id: d.id, name: d.name, projectName: p.name });
      }
    }
    return docs.slice(0, 5);
  });

  ngOnInit(): void {
    this.loadData();
  }

  private loadData(): void {
    this.isLoading.set(true);
    const user = this.authService.currentUser();
    if (!user?.business_id) {
      this.isLoading.set(false);
      return;
    }

    this.businessService.getMyBusiness().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (biz) => {
        this.business.set(biz);
        this.isLoading.set(false);
      },
      error: () => this.isLoading.set(false)
    });

    this.businessService.getProjectsWithDocuments({ documentsLimit: 3 }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (projects: any[]) => {
        const mapped: Project[] = projects.map(p => ({
          id: p.id,
          name: p.name,
          description: p.description,
          tags: p.tags,
          isDefault: p.is_default || false,
          documents: (p.documents || []).map((d: any) => ({
            id: d.document_id || d.id,
            name: d.filename || d.name,
            size: '',
            uploadedAt: d.created_at || '',
            status: d.status || d.processing_status || 'ready',
            processingError: d.processing_error || d.processingError || null
          }))
        }));
        this.projects.set(mapped);
      },
      error: () => {}
    });

    this.businessService.getStorageUsage().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (usage) => {
        this.documentCount.set(usage.documents_count);
      },
      error: () => {}
    });

    // Load tool catalog for the "AI Tools Available" stat
    this.toolService.getToolCatalog().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      error: () => {}
    });
  }

  getFileIcon(name: string): string {
    if (name.endsWith('.pdf')) return '📄';
    if (name.endsWith('.docx') || name.endsWith('.doc')) return '📝';
    return '📎';
  }
}
