/**
 * Owner Settings Component
 * Account and business settings for owners
 */

import { ChangeDetectionStrategy, Component, DestroyRef, inject, OnInit, computed, signal } from '@angular/core';

import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuthService } from '@core/services/auth.service';
import { ToastService } from '@core/services/toast.service';
import { BusinessService } from '@core/services/business.service';
import { DomainCatalogService } from '@core/services/domain-catalog.service';
import { SubscriptionService } from '@core/services/subscription.service';
import { Business } from '@core/models/business.model';
import { UsageLimit } from '@core/models/subscription.model';

interface NotificationSetting {
  key: string;
  title: string;
  description: string;
  enabled: boolean;
}

@Component({
  selector: 'app-owner-settings',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './owner-settings.component.html',
  styleUrls: ['./owner-settings.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class OwnerSettingsComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly businessService = inject(BusinessService);
  private readonly domainCatalog = inject(DomainCatalogService);
  private readonly subscriptionService = inject(SubscriptionService);
  private readonly destroyRef = inject(DestroyRef);
  
  isSaving = signal(false);
  isSavingBusiness = signal(false);
  isSavingPassword = signal(false);
  isDeletingAccount = signal(false);
  isConfirmingAccountDelete = signal(false);
  
  user = this.authService.currentUser();
  userInitials = this.user?.name?.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) || 'U';
  
  business = signal<Business | null>(null);
  readonly subscriptionSnapshot = this.subscriptionService.snapshot;

  businessInitials = computed(() => {
    const name = this.business()?.business_name || this.user?.name || 'Workspace';
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  });

  planLabel = computed(() => {
    const plan = this.subscriptionSnapshot()?.plan || this.business()?.plan || 'free';
    return plan.charAt(0).toUpperCase() + plan.slice(1);
  });

  planStatusLabel = computed(() => {
    const status = this.subscriptionSnapshot()?.status || 'free';
    return status.replace('_', ' ').replace(/\b\w/g, char => char.toUpperCase());
  });

  storageLimitLabel = computed(() => {
    const storage = this.subscriptionSnapshot()?.entitlements?.['storage_bytes'];
    return storage ? this.formatBytes(storage.limit) : 'Plan';
  });

  queryUsageLabel = computed(() => this.usageLine(this.subscriptionSnapshot()?.entitlements?.['ai_actions'], 'Ask AI actions'));

  documentUsageLabel = computed(() => this.usageLine(this.subscriptionSnapshot()?.entitlements?.['documents'], 'documents'));

  domainLabel = computed(() => {
    const domain = this.business()?.domain;
    return domain ? this.domainCatalog.domainName(domain) : 'Workspace';
  });

  businessLocationLabel = computed(() => {
    const location = this.business()?.location;
    return [location?.area, location?.city].filter(Boolean).join(', ') || 'Location not set';
  });

  profileForm: FormGroup = this.fb.group({
    name: [this.user?.name || '', Validators.required],
    email: [{value: this.user?.email || '', disabled: true}],
    phone: [this.user?.phone || '']
  });
  
  businessForm: FormGroup = this.fb.group({
    business_name: ['', Validators.required],
    city: [''],
    area: [''],
    address: [''],
    phone: [''],
    email: [''],
    website: ['']
  });
  
  passwordForm: FormGroup = this.fb.group({
    currentPassword: ['', Validators.required],
    newPassword: ['', [Validators.required, Validators.minLength(6)]],
    confirmPassword: ['', Validators.required]
  });
  
  notifications = signal<NotificationSetting[]>([
    { key: 'email_daily', title: 'Daily Summary', description: 'Receive a daily email with conversation stats', enabled: true },
    { key: 'email_weekly', title: 'Weekly Report', description: 'Get a weekly analytics report', enabled: true },
    { key: 'sms_alerts', title: 'SMS Alerts', description: 'Get SMS for important updates', enabled: false },
    { key: 'marketing', title: 'Marketing Updates', description: 'Receive tips and product updates', enabled: true }
  ]);
  
  getDomainName(domainId: string): string {
    return this.domainCatalog.domainName(domainId);
  }

  ngOnInit(): void {
    if (this.user?.business_id) {
      this.subscriptionService.loadSnapshot().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        error: () => {}
      });

      this.businessService.getMyBusiness().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: (biz) => {
          this.business.set(biz);
          if (biz) {
            this.businessForm.patchValue({
              business_name: biz.business_name || '',
              city: biz.location?.city || '',
              area: biz.location?.area || '',
              address: biz.location?.address || '',
              phone: biz.contact?.phone || '',
              email: biz.contact?.email || '',
              website: biz.contact?.website || ''
            });
          }
        }
      });
    }
  }

  saveProfile(): void {
    if (this.profileForm.invalid) {
      return;
    }
    
    this.isSaving.set(true);
    
    const { name, phone } = this.profileForm.value;
    
    this.authService.updateProfile({ name, phone }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.isSaving.set(false);
        this.toast.success({ title: 'Profile Updated', message: 'Your changes have been saved' });
      },
      error: (err) => {
        this.isSaving.set(false);
        const errorMsg = err.error?.error?.message || 'Failed to update profile';
        this.toast.error({ title: 'Error', message: errorMsg });
      }
    });
  }
  
  changePassword(): void {
    if (this.passwordForm.invalid) {
      return;
    }
    
    if (this.passwordForm.value.newPassword !== this.passwordForm.value.confirmPassword) {
      this.toast.error({ title: 'Error', message: 'Passwords do not match' });
      return;
    }
    
    const { currentPassword, newPassword } = this.passwordForm.value;
    
    this.isSavingPassword.set(true);
    this.authService.changePassword(currentPassword, newPassword).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.isSavingPassword.set(false);
        this.toast.success({ title: 'Password Changed', message: 'Your password has been updated' });
        this.passwordForm.reset();
      },
      error: (err) => {
        this.isSavingPassword.set(false);
        const errorMsg = err.error?.error?.message || 'Failed to change password';
        this.toast.error({ title: 'Error', message: errorMsg });
      }
    });
  }
  
  toggleNotification(key: string): void {
    this.notifications.update(notifications => notifications.map(notification =>
      notification.key === key
        ? { ...notification, enabled: !notification.enabled }
        : notification
    ));
  }

  requestAccountDelete(): void {
    this.isConfirmingAccountDelete.set(true);
  }

  cancelAccountDelete(): void {
    if (this.isDeletingAccount()) return;
    this.isConfirmingAccountDelete.set(false);
  }

  deleteAccount(): void {
    if (this.isDeletingAccount()) return;

    this.isDeletingAccount.set(true);
    this.authService.deleteAccount().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      error: (err) => {
        this.isDeletingAccount.set(false);
        const errorMsg = err.error?.error?.message || err.error?.message || 'Failed to delete account';
        this.toast.error({ title: 'Account deletion failed', message: errorMsg });
      }
    });
  }

  saveBusinessProfile(): void {
    if (this.businessForm.invalid) return;

    this.isSavingBusiness.set(true);
    const formValue = this.businessForm.value;

    this.businessService.updateMyBusiness(formValue).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (updated) => {
        this.business.set(updated);
        this.isSavingBusiness.set(false);
        this.toast.success({ title: 'Saved', message: 'Business information updated' });
      },
      error: () => {
        this.isSavingBusiness.set(false);
        this.toast.error({ title: 'Error', message: 'Failed to update business information' });
      }
    });
  }

  private usageLine(limit: UsageLimit | undefined, label: string): string {
    if (!limit) return `Included ${label}`;
    if (limit.limit === -1) return `${limit.used} of unlimited ${label}`;
    const reset = limit.reset_label ? ` · ${limit.reset_label}` : '';
    return `${limit.used}/${limit.limit} ${label}${reset}`;
  }

  private formatBytes(bytes: number): string {
    if (bytes < 0) return 'Unlimited';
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
}
