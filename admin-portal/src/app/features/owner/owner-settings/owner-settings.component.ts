/**
 * Owner Settings Component
 * Account and business settings for owners
 */

import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';

@Component({
  selector: 'app-owner-settings',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './owner-settings.component.html',
  styleUrls: ['./owner-settings.component.scss']
})
export class OwnerSettingsComponent {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly toast = inject(ToastService);
  
  isSaving = signal(false);
  
  user = this.authService.currentUser();
  userInitials = this.user?.name?.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) || 'U';
  
  profileForm: FormGroup = this.fb.group({
    name: [this.user?.name || '', Validators.required],
    email: [{value: this.user?.email || '', disabled: true}],
    phone: [this.user?.phone || '']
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
  
  saveProfile(): void {
    if (this.profileForm.invalid) {
      return;
    }
    
    this.isSaving.set(true);
    
    const { name, phone } = this.profileForm.value;
    
    this.authService.updateProfile({ name, phone }).subscribe({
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
    
    this.authService.changePassword(currentPassword, newPassword).subscribe({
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
}
