/**
 * Register Component
 * Account registration for legal practitioners
 */

import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';

import { RouterLink, Router } from '@angular/router';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule, AbstractControl, ValidationErrors } from '@angular/forms';
import { AuthService } from '@core/services/auth.service';
import { ToastService } from '@core/services/toast.service';
import { ResponsiveOverlayComponent } from '@shared/components/modals/responsive-overlay/responsive-overlay.component';
import {
  Check,
  CircleAlert,
  ClipboardCheck,
  Eye,
  EyeOff,
  FileCheck2,
  KeyRound,
  Loader2,
  LucideAngularModule,
  LucideIconProvider,
  LUCIDE_ICONS,
  Mail,
  SearchCheck,
  UserPlus,
} from 'lucide-angular';

// Custom password validator matching backend requirements
function passwordValidator(control: AbstractControl): ValidationErrors | null {
  const value = control.value;
  if (!value) return null;

  const errors: ValidationErrors = {};

  if (value.length < 8) errors['minlength'] = true;
  if (!/[A-Z]/.test(value)) errors['noUppercase'] = true;
  if (!/[a-z]/.test(value)) errors['noLowercase'] = true;
  if (!/\d/.test(value)) errors['noDigit'] = true;

  return Object.keys(errors).length ? errors : null;
}

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [RouterLink, ReactiveFormsModule, ResponsiveOverlayComponent, LucideAngularModule],
  providers: [
    {
      provide: LUCIDE_ICONS,
      multi: true,
      useValue: new LucideIconProvider({
        Check,
        CircleAlert,
        ClipboardCheck,
        Eye,
        EyeOff,
        FileCheck2,
        KeyRound,
        Loader2,
        Mail,
        SearchCheck,
        UserPlus,
      }),
    },
  ],
  templateUrl: './register.component.html',
  styleUrls: ['./register.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class RegisterComponent {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  showPassword = signal(false);
  isLoading = signal(false);
  errorMessage = signal('');
  showTermsModal = signal(false);
  showPrivacyModal = signal(false);

  benefits = [
    'Start with a CNR and build a source-linked matter record',
    'Mark AI obligations as unreviewed until a lawyer accepts them',
    'Generate a hearing packet that shows what is ready, missing, or stale'
  ];

  registerForm: FormGroup = this.fb.group({
    name: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(100)]],
    email: ['', [Validators.required, Validators.email]],
    phone: ['', [Validators.required, Validators.pattern(/^[6-9]\d{9}$/)]],
    password: ['', [Validators.required, passwordValidator]],
    terms: [false, [Validators.requiredTrue]]
  });

  isFieldInvalid(field: string): boolean {
    const control = this.registerForm.get(field);
    return !!(control && control.invalid && control.touched);
  }

  onSubmit(): void {
    if (this.registerForm.invalid) {
      this.registerForm.markAllAsTouched();
      return;
    }

    this.isLoading.set(true);
    this.errorMessage.set('');

    const formValue = this.registerForm.value;
    const registerData = {
      name: formValue.name.trim(),
      email: formValue.email.trim().toLowerCase(),
      phone: '+91' + formValue.phone,
      password: formValue.password
    };

    this.authService.register(registerData).subscribe({
      next: (response) => {
        this.isLoading.set(false);
        if (response.success) {
          this.toast.success({ title: 'Account created!', message: 'Welcome to OmInsights' });
          this.router.navigate(['/my/dashboard']);
        } else {
          this.errorMessage.set(response.message || 'Registration failed');
        }
      },
      error: (err) => {
        this.isLoading.set(false);
        this.errorMessage.set(err.message || 'An error occurred');
      }
    });
  }
}
