/**
 * Workspace Tools View
 * Browse and manage AI tools available for this business vertical.
 */

import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal, computed, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ToolService } from '@core/services/tool.service';
import { IdentityScopeService } from '@core/services/identity-scope.service';
import { Tool, getTierBadgeClass } from '@core/models/tool.model';
import { getToolIcon } from '@core/utils/tool-icon.util';
import { ToolWizardComponent } from './tool-wizard/tool-wizard.component';

@Component({
  selector: 'app-workspace-tools',
  standalone: true,
  imports: [FormsModule, ToolWizardComponent],
  templateUrl: './workspace-tools.component.html',
  styleUrls: ['./workspace-tools.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class WorkspaceToolsComponent implements OnInit {
  readonly toolService = inject(ToolService);
  private readonly router = inject(Router);
  private readonly identityScope = inject(IdentityScopeService);
  private readonly destroyRef = inject(DestroyRef);

  tools = computed(() => this.toolService.tools().filter(t => t.source !== 'custom'));
  customTools = this.toolService.customTools;
  
  isLoading = computed(() => this.toolService.isLoading());
  searchQuery = signal('');

  filteredTools = computed(() => {
    const q = this.searchQuery().toLowerCase().trim();
    const all = this.tools();
    if (!q) return all;
    return all.filter(t =>
      t.name.toLowerCase().includes(q) ||
      t.description.toLowerCase().includes(q) ||
      t.category?.toLowerCase().includes(q)
    );
  });

  filteredCustomTools = computed(() => {
    const q = this.searchQuery().toLowerCase().trim();
    const all = this.customTools();
    if (!q) return all;
    return all.filter(t =>
      t.name.toLowerCase().includes(q) ||
      t.description.toLowerCase().includes(q) ||
      t.category?.toLowerCase().includes(q)
    );
  });

  availableCount = computed(() => this.tools().filter(t => t.available).length);
  
  // Custom tool state
  isDialogOpen = signal(false);
  editingTool = signal<Tool | null>(null);
  readonly customToolAuthoringEnabled = computed(() => this.toolService.customToolAuthoringEnabled());
  readonly customToolLimitLabel = computed(() => {
    const limit = this.toolService.customToolLimit();
    return limit === null ? 'Unlimited' : `${this.customTools().length}/${limit}`;
  });
  readonly customToolLimitReached = computed(() => {
    const remaining = this.toolService.customToolRemaining();
    return remaining !== null && remaining <= 0;
  });

  readonly getTierBadgeClass = getTierBadgeClass;
  readonly getToolIcon = getToolIcon;

  ngOnInit(): void {
    this.toolService.getToolCatalog().pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
    this.toolService.getCustomTools().pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
  }

  useTool(tool: Tool): void {
    sessionStorage.setItem('om_selected_tool', JSON.stringify({
      tool_id: tool.tool_id,
      name: tool.name,
      slug: tool.slug,
      scope_key: this.identityScope.capture().key
    }));
    this.router.navigate(['/my/chat']);
  }

  // --- Custom Tool Actions ---

  openCreateDialog(): void {
    if (!this.customToolAuthoringEnabled()) {
      return;
    }
    if (this.customToolLimitReached()) {
      alert('You have reached your custom tool limit for the current plan. Delete an existing tool or upgrade to create another.');
      return;
    }
    this.editingTool.set(null);
    this.isDialogOpen.set(true);
  }

  openEditDialog(tool: Tool): void {
    if (!this.customToolAuthoringEnabled()) {
      return;
    }
    this.editingTool.set(tool);
    this.isDialogOpen.set(true);
  }

  toggleTool(tool: Tool): void {
    if (!this.customToolAuthoringEnabled()) {
      return;
    }
    this.toolService.toggleCustomTool(tool.tool_id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
  }

  deleteTool(tool: Tool): void {
    if (!this.customToolAuthoringEnabled()) {
      return;
    }
    if (confirm(`Are you sure you want to delete "${tool.name}"? This action cannot be undone.`)) {
      this.toolService.deleteCustomTool(tool.tool_id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
    }
  }

  refreshCustomTools(): void {
    this.toolService.getCustomTools({ forceRefresh: true }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
  }
}
