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
  template: `
    <div class="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <!-- Header -->
      <div class="mb-8">
        <h1 class="text-3xl font-bold text-gray-900">Settings</h1>
        <p class="text-gray-600 mt-1">Manage your account and preferences</p>
      </div>
      
      <!-- Settings Sections -->
      <div class="space-y-6">
        <!-- Profile Section -->
        <div class="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          <div class="px-6 py-4 border-b border-gray-100">
            <h2 class="font-bold text-gray-900">Profile Information</h2>
            <p class="text-sm text-gray-500">Update your personal details</p>
          </div>
          <form [formGroup]="profileForm" (ngSubmit)="saveProfile()" class="p-6 space-y-6">
            <div class="flex items-center gap-6">
              <div class="w-20 h-20 rounded-full gradient-primary flex items-center justify-center text-white text-2xl font-bold">
                {{ userInitials }}
              </div>
              <div>
                <button type="button" class="btn-secondary btn-sm">Change Photo</button>
                <p class="text-xs text-gray-500 mt-2">JPG, PNG. Max 2MB</p>
              </div>
            </div>
            
            <div class="grid md:grid-cols-2 gap-6">
              <div>
                <label class="label">Full Name</label>
                <input type="text" formControlName="name" class="input">
              </div>
              <div>
                <label class="label">Email Address</label>
                <input type="email" formControlName="email" class="input" [disabled]="true">
                <p class="helper-text">Contact support to change email</p>
              </div>
              <div>
                <label class="label">Phone Number</label>
                <input type="tel" formControlName="phone" class="input">
              </div>
            </div>
            
            <div class="flex justify-end">
              <button type="submit" class="btn-primary btn-md" [disabled]="isSaving()">
                @if (isSaving()) {
                  Saving...
                } @else {
                  Save Changes
                }
              </button>
            </div>
          </form>
        </div>
        
        <!-- Password Section -->
        <div class="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          <div class="px-6 py-4 border-b border-gray-100">
            <h2 class="font-bold text-gray-900">Change Password</h2>
            <p class="text-sm text-gray-500">Update your password regularly for security</p>
          </div>
          <form [formGroup]="passwordForm" (ngSubmit)="changePassword()" class="p-6 space-y-6">
            <div class="grid md:grid-cols-2 gap-6">
              <div>
                <label class="label">Current Password</label>
                <input type="password" formControlName="currentPassword" class="input">
              </div>
              <div></div>
              <div>
                <label class="label">New Password</label>
                <input type="password" formControlName="newPassword" class="input">
              </div>
              <div>
                <label class="label">Confirm New Password</label>
                <input type="password" formControlName="confirmPassword" class="input">
              </div>
            </div>
            
            <div class="flex justify-end">
              <button type="submit" class="btn-primary btn-md">Update Password</button>
            </div>
          </form>
        </div>
        
        <!-- Notifications Section -->
        <div class="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          <div class="px-6 py-4 border-b border-gray-100">
            <h2 class="font-bold text-gray-900">Notifications</h2>
            <p class="text-sm text-gray-500">Choose what updates you receive</p>
          </div>
          <div class="p-6 space-y-4">
            @for (notification of notifications; track notification.key) {
              <div class="flex items-center justify-between py-3">
                <div>
                  <p class="font-medium text-gray-900">{{ notification.title }}</p>
                  <p class="text-sm text-gray-500">{{ notification.description }}</p>
                </div>
                <label class="relative inline-flex items-center cursor-pointer">
                  <input 
                    type="checkbox" 
                    [checked]="notification.enabled"
                    (change)="toggleNotification(notification.key)"
                    class="sr-only peer"
                  >
                  <div class="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                </label>
              </div>
            }
          </div>
        </div>
        
        <!-- Danger Zone -->
        <div class="bg-white rounded-2xl shadow-sm border border-red-200 overflow-hidden">
          <div class="px-6 py-4 border-b border-red-100 bg-red-50">
            <h2 class="font-bold text-red-800">Danger Zone</h2>
            <p class="text-sm text-red-600">Irreversible actions</p>
          </div>
          <div class="p-6">
            <div class="flex items-center justify-between">
              <div>
                <p class="font-medium text-gray-900">Delete Account</p>
                <p class="text-sm text-gray-500">Permanently delete your account and all data</p>
              </div>
              <button class="btn-danger btn-sm">Delete Account</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    :host {
      display: block;
    }
  `]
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
    email: [this.user?.email || ''],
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
