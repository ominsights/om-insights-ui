/**
 * Owner Settings Component
 * Account and business settings for owners
 */

import { ChangeDetectionStrategy, Component, DestroyRef, inject, OnInit, signal } from '@angular/core';

import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuthService } from '@core/services/auth.service';
import { ToastService } from '@core/services/toast.service';
import { BusinessService } from '@core/services/business.service';
import { DomainCatalogService } from '@core/services/domain-catalog.service';
import { Business } from '@core/models/business.model';

@Component({
  selector: 'app-owner-settings',
  standalone: true,
  imports: [ReactiveFormsModule],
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
  private readonly destroyRef = inject(DestroyRef);
  
  isSaving = signal(false);
  isSavingBusiness = signal(false);
  
  user = this.authService.currentUser();
  userInitials = this.user?.name?.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) || 'U';
  
  business = signal<Business | null>(null);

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
  
  notifications = [
    { key: 'email_daily', title: 'Daily Summary', description: 'Receive a daily email with conversation stats', enabled: true },
    { key: 'email_weekly', title: 'Weekly Report', description: 'Get a weekly analytics report', enabled: true },
    { key: 'sms_alerts', title: 'SMS Alerts', description: 'Get SMS for important updates', enabled: false },
    { key: 'marketing', title: 'Marketing Updates', description: 'Receive tips and product updates', enabled: true }
  ];
  
  getDomainName(domainId: string): string {
    return this.domainCatalog.domainName(domainId);
  }

  ngOnInit(): void {
    if (this.user?.business_id) {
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
    
    this.authService.changePassword(currentPassword, newPassword).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.toast.success({ title: 'Password Changed', message: 'Your password has been updated' });
        this.passwordForm.reset();
      },
      error: (err) => {
        const errorMsg = err.error?.error?.message || 'Failed to change password';
        this.toast.error({ title: 'Error', message: errorMsg });
      }
    });
  }
  
  toggleNotification(key: string): void {
    const notification = this.notifications.find(n => n.key === key);
    if (notification) {
      notification.enabled = !notification.enabled;
    }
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
}
