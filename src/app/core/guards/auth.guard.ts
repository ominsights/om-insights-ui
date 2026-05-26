/**
 * Authentication Guards
 */

import { inject } from '@angular/core';
import { Router, CanActivateFn } from '@angular/router';
import { AuthService } from '@core/services/auth.service';

/**
 * Guard for authenticated routes
 */
export const authGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);
  
  if (authService.isAuthenticated()) {
    return true;
  }
  
  return router.createUrlTree(['/login']);
};

/**
 * Guard for guest-only routes (login, register)
 */
export const guestGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);
  
  if (!authService.isAuthenticated()) {
    return true;
  }
  
  // Redirect to appropriate dashboard
  if (authService.isAdmin()) {
    return router.createUrlTree(['/admin/dashboard']);
  } else {
    return router.createUrlTree(['/my/dashboard']);
  }
};

/**
 * Guard for admin-only routes
 */
export const adminGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);
  
  if (authService.isAdmin()) {
    return true;
  }
  
  return router.createUrlTree(['/my/dashboard']);
};

/**
 * Guard for business owner routes
 */
export const businessOwnerGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);
  
  if (authService.isBusinessOwner()) {
    return true;
  }
  
  if (authService.isAdmin()) {
    return router.createUrlTree(['/admin/dashboard']);
  } else {
    return router.createUrlTree(['/login']);
  }
};
