/**
 * Business Detail Component
 * Beautiful business detail view with modern cards
 */

import { Component, inject, OnInit, OnDestroy, signal, ChangeDetectionStrategy } from '@angular/core';
import { TitleCasePipe } from '@angular/common';
import { RouterModule, ActivatedRoute, Router } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { BusinessStore } from '@core/store';
import { ToastService } from '@core/services';
import { BusinessStatus, STATUS_CONFIGS, canTransitionTo } from '@core/models';
import { BUSINESS_CATEGORIES } from '@core/config/legacy.config';
import { CardComponent, ButtonComponent, StatusBadgeComponent, SpinnerComponent, BadgeComponent } from '@shared/components';
import { ConfirmDialogComponent } from '@shared/components/modals';

@Component({
  selector: 'app-business-detail',
  standalone: true,
  imports: [RouterModule, LucideAngularModule, CardComponent, ButtonComponent, StatusBadgeComponent, SpinnerComponent, BadgeComponent, TitleCasePipe, ConfirmDialogComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page-container">
      @if (store.isLoading()) {
        <div class="glass-card p-20 flex items-center justify-center">
          <div class="text-center">
            <div class="w-20 h-20 mx-auto mb-4 rounded-3xl bg-gradient-to-br from-blue-100 to-purple-100 flex items-center justify-center animate-pulse">
              <lucide-icon name="loader-2" [size]="40" class="text-blue-600 animate-spin"></lucide-icon>
            </div>
            <p class="text-gray-500 font-medium">Loading business details...</p>
          </div>
        </div>
      } @else if (!store.selectedBusiness()) {
        <div class="glass-card p-16 text-center">
          <div class="w-24 h-24 mx-auto mb-6 rounded-3xl bg-red-100 flex items-center justify-center">
            <lucide-icon name="alert-circle" [size]="48" class="text-red-500"></lucide-icon>
          </div>
          <h2 class="text-2xl font-bold text-gray-900 mb-2">Business Not Found</h2>
          <p class="text-gray-500 mb-6">The business you're looking for doesn't exist or has been deleted.</p>
          <a routerLink="/businesses" class="btn-primary btn-md"><lucide-icon name="arrow-left" [size]="18"></lucide-icon> Back to Businesses</a>
        </div>
      } @else {
        @let business = store.selectedBusiness()!;
        
        <!-- Header -->
        <div class="mb-8 animate-slide-up">
          <a routerLink="/businesses" class="inline-flex items-center gap-2 text-sm text-gray-500 hover:text-gray-700 mb-4 group">
            <lucide-icon name="arrow-left" [size]="16" class="group-hover:-translate-x-1 transition-transform"></lucide-icon> Back to Businesses
          </a>
          
          <div class="glass-card p-6">
            <div class="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
              <div class="flex items-center gap-5">
                <div class="w-20 h-20 rounded-3xl bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white font-bold text-3xl shadow-2xl shadow-blue-500/30">
                  {{ business.business_name.charAt(0).toUpperCase() }}
                </div>
                <div>
                  <div class="flex items-center gap-3 mb-1">
                    <h1 class="text-2xl lg:text-3xl font-bold text-gray-900">{{ business.business_name }}</h1>
                    <app-status-badge [status]="business.status" size="lg"></app-status-badge>
                  </div>
                  <p class="text-gray-500 flex items-center gap-2">
                    <lucide-icon name="hash" [size]="14"></lucide-icon>
                    {{ business.business_id }}
                  </p>
                </div>
              </div>
              
              <div class="flex items-center gap-3">
                <a [routerLink]="['edit']" class="btn-secondary btn-md"><lucide-icon name="pencil" [size]="18"></lucide-icon> Edit</a>
                @if (business.status !== 'live') {
                  <button [disabled]="!canGoLive(business.status) || store.isSaving()" (click)="onGoLive()" class="btn-primary btn-md">
                    @if (store.isSaving()) { <lucide-icon name="loader-2" [size]="18" class="animate-spin"></lucide-icon> }
                    @else { <lucide-icon name="play" [size]="18"></lucide-icon> }
                    Go Live
                  </button>
                } @else {
                  <button [disabled]="store.isSaving()" (click)="onSuspend()" class="btn-danger btn-md">
                    @if (store.isSaving()) { <lucide-icon name="loader-2" [size]="18" class="animate-spin"></lucide-icon> }
                    @else { <lucide-icon name="pause" [size]="18"></lucide-icon> }
                    Suspend
                  </button>
                }
              </div>
            </div>
          </div>
        </div>

        <!-- Content Grid -->
        <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <!-- Main Content -->
          <div class="lg:col-span-2 space-y-6">
            <!-- Business Info -->
            <div class="glass-card overflow-hidden animate-scale-in">
              <div class="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
                <div class="flex items-center gap-3">
                  <div class="p-2 bg-blue-100 rounded-xl"><lucide-icon name="building-2" [size]="20" class="text-blue-600"></lucide-icon></div>
                  <h2 class="text-lg font-bold text-gray-900">Business Information</h2>
                </div>
                <span class="badge badge-gray">{{ getCategoryLabel(business.category) }}</span>
              </div>
              <div class="p-6 grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div><label class="text-xs font-semibold text-gray-400 uppercase tracking-wider">Business Name</label><p class="mt-1 text-gray-900 font-medium">{{ business.business_name }}</p></div>
                <div><label class="text-xs font-semibold text-gray-400 uppercase tracking-wider">Category</label><p class="mt-1 text-gray-900 font-medium">{{ getCategoryLabel(business.category) }}</p></div>
                <div><label class="text-xs font-semibold text-gray-400 uppercase tracking-wider">Domain</label><p class="mt-1 text-gray-900 font-medium">{{ business.domain }} / {{ business.subdomain }}</p></div>
                <div><label class="text-xs font-semibold text-gray-400 uppercase tracking-wider">Plan</label><span class="badge mt-1" [class]="business.plan === 'free' ? 'badge-gray' : 'badge-primary'">{{ business.plan | titlecase }}</span></div>
              </div>
            </div>
            
            <!-- Location -->
            <div class="glass-card overflow-hidden animate-scale-in" style="animation-delay: 0.1s">
              <div class="px-6 py-4 border-b border-gray-100 flex items-center gap-3">
                <div class="p-2 bg-emerald-100 rounded-xl"><lucide-icon name="map-pin" [size]="20" class="text-emerald-600"></lucide-icon></div>
                <h2 class="text-lg font-bold text-gray-900">Location</h2>
              </div>
              <div class="p-6 grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div><label class="text-xs font-semibold text-gray-400 uppercase tracking-wider">City</label><p class="mt-1 text-gray-900 font-medium">{{ business.location.city }}</p></div>
                <div><label class="text-xs font-semibold text-gray-400 uppercase tracking-wider">Area</label><p class="mt-1 text-gray-900 font-medium">{{ business.location.area }}</p></div>
                @if (business.location.address) {
                  <div class="sm:col-span-2"><label class="text-xs font-semibold text-gray-400 uppercase tracking-wider">Full Address</label><p class="mt-1 text-gray-900 font-medium">{{ business.location.address }}</p></div>
                }
                @if (business.location.pincode) {
                  <div><label class="text-xs font-semibold text-gray-400 uppercase tracking-wider">Pincode</label><p class="mt-1 text-gray-900 font-medium">{{ business.location.pincode }}</p></div>
                }
              </div>
            </div>
            
            <!-- Contact -->
            <div class="glass-card overflow-hidden animate-scale-in" style="animation-delay: 0.2s">
              <div class="px-6 py-4 border-b border-gray-100 flex items-center gap-3">
                <div class="p-2 bg-purple-100 rounded-xl"><lucide-icon name="phone" [size]="20" class="text-purple-600"></lucide-icon></div>
                <h2 class="text-lg font-bold text-gray-900">Contact Information</h2>
              </div>
              <div class="p-6 grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div>
                  <label class="text-xs font-semibold text-gray-400 uppercase tracking-wider">Phone</label>
                  <p class="mt-1 text-gray-900 font-medium flex items-center gap-2"><lucide-icon name="phone" [size]="16" class="text-gray-400"></lucide-icon>{{ business.contact.phone }}</p>
                </div>
                @if (business.contact.email) {
                  <div><label class="text-xs font-semibold text-gray-400 uppercase tracking-wider">Email</label><p class="mt-1 text-gray-900 font-medium flex items-center gap-2"><lucide-icon name="mail" [size]="16" class="text-gray-400"></lucide-icon>{{ business.contact.email }}</p></div>
                }
                @if (business.contact.website) {
                  <div><label class="text-xs font-semibold text-gray-400 uppercase tracking-wider">Website</label><a [href]="business.contact.website" target="_blank" class="mt-1 text-blue-600 hover:text-blue-700 font-medium flex items-center gap-2"><lucide-icon name="globe" [size]="16"></lucide-icon>{{ business.contact.website }}</a></div>
                }
              </div>
            </div>

            <!-- AI Tools -->
            <div class="glass-card overflow-hidden animate-scale-in" style="animation-delay: 0.3s">
              <div class="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
                <div class="flex items-center gap-3">
                  <div class="p-2 bg-amber-100 rounded-xl"><lucide-icon name="wrench" [size]="20" class="text-amber-600"></lucide-icon></div>
                  <h2 class="text-lg font-bold text-gray-900">AI Tools</h2>
                </div>
                <a [routerLink]="['tools']" class="text-sm font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-1">Configure <lucide-icon name="arrow-right" [size]="14"></lucide-icon></a>
              </div>
              <div class="p-6">
                @if (store.isLoadingTools()) {
                  <div class="flex items-center justify-center py-8"><lucide-icon name="loader-2" [size]="24" class="text-gray-400 animate-spin"></lucide-icon></div>
                } @else if (store.selectedBusinessTools()) {
                  @let tools = store.selectedBusinessTools()!;
                  <p class="text-sm text-gray-500 mb-4"><span class="font-bold text-gray-900">{{ tools.total_enabled }}</span> tools enabled</p>
                  <div class="flex flex-wrap gap-2">
                    @for (tool of tools.available_tools.slice(0, 8); track tool.name) {
                      <span class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold" [class]="tool.enabled ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-500'">
                        <span class="w-1.5 h-1.5 rounded-full" [class]="tool.enabled ? 'bg-emerald-500' : 'bg-gray-400'"></span>
                        {{ tool.name }}
                      </span>
                    }
                    @if (tools.available_tools.length > 8) {
                      <span class="badge badge-gray">+{{ tools.available_tools.length - 8 }} more</span>
                    }
                  </div>
                } @else {
                  <p class="text-sm text-gray-500">Tools not loaded</p>
                }
              </div>
            </div>
          </div>
          
          <!-- Sidebar -->
          <div class="space-y-6">
            <!-- Owner -->
            <div class="glass-card p-6 animate-scale-in">
              <div class="flex items-center gap-3 mb-4">
                <div class="p-2 bg-blue-100 rounded-xl"><lucide-icon name="user" [size]="20" class="text-blue-600"></lucide-icon></div>
                <h2 class="text-lg font-bold text-gray-900">Owner</h2>
              </div>
              <div class="flex items-center gap-4">
                <div class="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white font-bold text-xl shadow-lg">
                  {{ business.owner_name.charAt(0).toUpperCase() }}
                </div>
                <div>
                  <p class="font-bold text-gray-900">{{ business.owner_name }}</p>
                  @if (business.owner_email) { <p class="text-sm text-gray-500">{{ business.owner_email }}</p> }
                </div>
              </div>
            </div>
            
            <!-- Status -->
            <div class="glass-card p-6 animate-scale-in" style="animation-delay: 0.1s">
              <div class="flex items-center gap-3 mb-4">
                <div class="p-2 bg-emerald-100 rounded-xl"><lucide-icon name="activity" [size]="20" class="text-emerald-600"></lucide-icon></div>
                <h2 class="text-lg font-bold text-gray-900">Status</h2>
              </div>
              <div class="space-y-4">
                <div class="flex items-center justify-between"><span class="text-sm text-gray-500">Current Status</span><app-status-badge [status]="business.status"></app-status-badge></div>
                @if (availableTransitions(business.status).length > 0) {
                  <div class="pt-4 border-t border-gray-100">
                    <p class="text-sm font-semibold text-gray-700 mb-3">Change Status</p>
                    <div class="flex flex-wrap gap-2">
                      @for (status of availableTransitions(business.status); track status) {
                        <button [disabled]="store.isSaving()" (click)="onChangeStatus(status)" class="btn-sm" [class]="status === 'live' ? 'btn-primary' : status === 'suspended' ? 'btn-danger' : 'btn-secondary'">
                          {{ getStatusLabel(status) }}
                        </button>
                      }
                    </div>
                  </div>
                }
              </div>
            </div>

            <!-- Timeline -->
            <div class="glass-card p-6 animate-scale-in" style="animation-delay: 0.2s">
              <div class="flex items-center gap-3 mb-4">
                <div class="p-2 bg-purple-100 rounded-xl"><lucide-icon name="clock" [size]="20" class="text-purple-600"></lucide-icon></div>
                <h2 class="text-lg font-bold text-gray-900">Timeline</h2>
              </div>
              <div class="space-y-3">
                <div class="flex items-center justify-between text-sm"><span class="text-gray-500">Created</span><span class="text-gray-900 font-medium">{{ formatDate(business.created_at) }}</span></div>
                <div class="flex items-center justify-between text-sm"><span class="text-gray-500">Updated</span><span class="text-gray-900 font-medium">{{ formatDate(business.updated_at) }}</span></div>
                @if (business.activated_at) {
                  <div class="flex items-center justify-between text-sm"><span class="text-gray-500">Activated</span><span class="text-gray-900 font-medium">{{ formatDate(business.activated_at) }}</span></div>
                }
              </div>
            </div>
            
            <!-- Danger Zone -->
            <div class="glass-card p-6 border-2 border-red-100 animate-scale-in" style="animation-delay: 0.3s">
              <div class="flex items-center gap-3 mb-3">
                <div class="p-2 bg-red-100 rounded-xl"><lucide-icon name="alert-triangle" [size]="20" class="text-red-600"></lucide-icon></div>
                <h3 class="font-bold text-red-600">Danger Zone</h3>
              </div>
              <p class="text-sm text-gray-500 mb-4">Permanently delete this business and all associated data. This action cannot be undone.</p>
              <button [disabled]="store.isSaving()" (click)="requestDelete()" class="btn-danger btn-sm w-full">
                <lucide-icon name="trash-2" [size]="16"></lucide-icon> Delete Business
              </button>
            </div>
          </div>
        </div>
      }
      @if (showDeleteConfirm()) {
        <app-confirm-dialog
          [open]="true"
          title="Delete Business"
          [message]="deleteBusinessConfirmMessage()"
          confirmText="Delete"
          cancelText="Cancel"
          tone="danger"
          (confirmed)="confirmDelete()"
          (canceled)="cancelDelete()">
        </app-confirm-dialog>
      }
    </div>
  `,
})
export class BusinessDetailComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  readonly store = inject(BusinessStore);
  readonly showDeleteConfirm = signal(false);
  readonly pendingDeleteBusinessId = signal('');
  readonly pendingDeleteBusinessName = signal('');
  
  ngOnInit(): void {
    const businessId = this.route.snapshot.paramMap.get('id');
    if (businessId) {
      this.store.loadBusiness(businessId);
      this.store.loadTools(businessId);
    }
  }
  
  ngOnDestroy(): void { this.store.clearSelectedBusiness(); }
  
  getCategoryLabel(category: string | undefined): string {
    if (!category) return 'Unknown';
    return BUSINESS_CATEGORIES.find(c => c.value === category)?.label ?? category;
  }
  
  getStatusLabel(status: BusinessStatus): string {
    return STATUS_CONFIGS[status]?.label ?? status;
  }
  
  canGoLive(currentStatus: BusinessStatus): boolean {
    return canTransitionTo(currentStatus, BusinessStatus.LIVE);
  }
  
  availableTransitions(currentStatus: BusinessStatus): BusinessStatus[] {
    return STATUS_CONFIGS[currentStatus]?.allowedTransitions ?? [];
  }
  
  formatDate(dateString: string): string {
    return new Date(dateString).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  }
  
  onGoLive(): void {
    const business = this.store.selectedBusiness();
    if (business) this.store.changeStatus(business.business_id, { new_status: BusinessStatus.LIVE, reason: 'Activated from admin portal' });
  }
  
  onSuspend(): void {
    const business = this.store.selectedBusiness();
    if (business) this.store.changeStatus(business.business_id, { new_status: BusinessStatus.SUSPENDED, reason: 'Suspended from admin portal' });
  }
  
  onChangeStatus(status: BusinessStatus): void {
    const business = this.store.selectedBusiness();
    if (business) this.store.changeStatus(business.business_id, { new_status: status, reason: `Status changed to ${status} from admin portal` });
  }
  
  requestDelete(): void {
    const business = this.store.selectedBusiness();
    if (!business) {
      return;
    }
    this.pendingDeleteBusinessId.set(business.business_id);
    this.pendingDeleteBusinessName.set(business.business_name);
    this.showDeleteConfirm.set(true);
  }

  confirmDelete(): void {
    const businessId = this.pendingDeleteBusinessId() || this.store.selectedBusiness()?.business_id;
    if (!businessId) {
      this.showDeleteConfirm.set(false);
      this.pendingDeleteBusinessId.set('');
      this.pendingDeleteBusinessName.set('');
      return;
    }

    this.store.deleteBusiness(businessId);
    this.router.navigate(['/businesses']);
    this.showDeleteConfirm.set(false);
    this.pendingDeleteBusinessId.set('');
    this.pendingDeleteBusinessName.set('');
  }

  cancelDelete(): void {
    this.showDeleteConfirm.set(false);
    this.pendingDeleteBusinessId.set('');
    this.pendingDeleteBusinessName.set('');
  }

  deleteBusinessConfirmMessage(): string {
    const name = this.pendingDeleteBusinessName() || this.store.selectedBusiness()?.business_name || 'this business';
    return `Delete "${name}"? This action cannot be undone.`;
  }
}
