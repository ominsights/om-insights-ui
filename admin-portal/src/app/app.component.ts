/**
 * Root Application Component
 */

import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { LoadingBarComponent } from '@shared/components/feedback/loading-bar/loading-bar.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, LoadingBarComponent],
  template: `
    <app-loading-bar></app-loading-bar>
    <router-outlet></router-outlet>
  `,
})
export class AppComponent {}
