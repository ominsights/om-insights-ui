/**
 * Login Component
 * User authentication page
 */

import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';

import { RouterLink, Router } from '@angular/router';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule, FormsModule } from '@angular/forms';
import { AuthService } from '@core/services/auth.service';
import { ToastService } from '@core/services/toast.service';
import { environment } from '@env';
import { ResponsiveOverlayComponent } from '@shared/components/modals/responsive-overlay/responsive-overlay.component';
import {
  Check,
  CheckCircle2,
  CircleAlert,
  ClipboardCheck,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  LogIn,
  LucideAngularModule,
  LucideIconProvider,
  LUCIDE_ICONS,
  Mail,
  ShieldCheck,
} from 'lucide-angular';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [RouterLink, ReactiveFormsModule, FormsModule, ResponsiveOverlayComponent, LucideAngularModule],
  providers: [
    {
      provide: LUCIDE_ICONS,
      multi: true,
      useValue: new LucideIconProvider({
        Check,
        CheckCircle2,
        CircleAlert,
        ClipboardCheck,
        Eye,
        EyeOff,
        KeyRound,
        Loader2,
        LogIn,
        Mail,
        ShieldCheck,
      }),
    },
  ],
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class LoginComponent {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  readonly showDemoLogin = environment.features.demoLogin && !!environment.demoCredentials;
  readonly demoEmail = environment.demoCredentials?.email ?? '';
  readonly demoPassword = environment.demoCredentials?.password ?? '';

  showPassword = signal(false);
  isLoading = signal(false);
  errorMessage = signal('');
  
  // Forgot password state
  showForgotPassword = signal(false);
  resetEmail = '';
  isResetting = signal(false);
  resetError = signal('');
  resetEmailSent = signal(false);

  loginForm: FormGroup = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]]
  });

  isFieldInvalid(field: string): boolean {
    const control = this.loginForm.get(field);
    return !!(control && control.invalid && control.touched);
  }

  useDemoCredentials(): void {
    this.loginForm.patchValue({
      email: this.demoEmail,
      password: this.demoPassword,
    });
    this.errorMessage.set('');
  }

  onSubmit(): void {
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }

    this.isLoading.set(true);
    this.errorMessage.set('');

    this.authService.login(this.loginForm.value).subscribe({
      next: (response) => {
        this.isLoading.set(false);
        if (response.success) {
          this.toast.success({ title: 'Welcome back!', message: `Logged in as ${response.user.name}` });

          // Redirect based on role
          if (response.user.role === 'admin' || response.user.role === 'super_admin') {
            this.router.navigate(['/admin/dashboard']);
          } else {
            this.router.navigate(['/my/dashboard']);
          }
        } else {
          this.errorMessage.set(response.message || 'Login failed');
        }
      },
      error: (err) => {
        this.isLoading.set(false);
        this.errorMessage.set(err.message || 'An error occurred');
      }
    });
  }

  onForgotPassword(): void {
    if (!this.resetEmail || !this.resetEmail.includes('@')) {
      this.resetError.set('Please enter a valid email address');
      return;
    }

    this.isResetting.set(true);
    this.resetError.set('');

    // Simulate API call - in production, call authService.forgotPassword()
    setTimeout(() => {
      this.isResetting.set(false);
      this.resetEmailSent.set(true);
      this.toast.success({ 
        title: 'Email sent', 
        message: 'Check your inbox for the reset link' 
      });
    }, 1500);
  }
}
