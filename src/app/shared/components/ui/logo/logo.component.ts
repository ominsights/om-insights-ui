/**
 * Logo Component
 * Reusable OmInsights logo with optional link to landing page
 */

import { Component, input } from '@angular/core';
import { NgClass, NgStyle } from '@angular/common';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-logo',
  standalone: true,
  imports: [NgClass, NgStyle, RouterLink],
  template: `
    <a 
      [routerLink]="linkTo()" 
      class="flex items-center gap-3 hover:opacity-90 transition-opacity"
      [attr.aria-label]="'OmInsights - Go to ' + (linkTo() === '/' ? 'home' : 'dashboard')"
    >
      <!-- Logo Icon -->
      <div class="flex-shrink-0" [ngStyle]="{'width.px': size(), 'height.px': size()}">
        <svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" class="w-full h-full">
          <!-- Chat bubble background -->
          <path d="M6 12C6 8.68629 8.68629 6 12 6H36C39.3137 6 42 8.68629 42 12V32C42 35.3137 39.3137 38 36 38H14L6 46V12Z" fill="#1a2744"/>
          <!-- Lightning bolt -->
          <path d="M26 14L18 26H23L22 34L30 22H25L26 14Z" fill="#10b981"/>
        </svg>
      </div>
      <!-- Text -->
      @if (showText()) {
        <span 
          class="font-bold text-gray-900"
          [ngClass]="{
            'text-xl': size() <= 40,
            'text-2xl': size() > 40
          }"
        >OmInsights</span>
      }
    </a>
  `
})
export class LogoComponent {
  readonly size = input<number>(40);
  readonly showText = input<boolean>(true);
  readonly linkTo = input<string>('/');
}
