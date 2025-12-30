/**
 * Main Layout Component
 * Application shell with sidebar and header
 */

import { Component, signal, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { SidebarComponent } from '../sidebar/sidebar.component';
import { HeaderComponent } from '../header/header.component';
import { ToastContainerComponent } from '../../shared/components';

@Component({
  selector: 'app-main-layout',
  standalone: true,
  imports: [
    CommonModule, 
    RouterModule, 
    SidebarComponent, 
    HeaderComponent,
    ToastContainerComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex h-screen bg-gray-50">
      <!-- Sidebar -->
      <app-sidebar 
        [isOpen]="sidebarOpen()"
        (close)="closeSidebar()"
      ></app-sidebar>
      
      <!-- Main content area -->
      <div class="flex-1 flex flex-col min-w-0 overflow-hidden">
        <!-- Header -->
        <app-header 
          (toggleSidebar)="toggleSidebar()"
        ></app-header>
        
        <!-- Page content -->
        <main class="flex-1 overflow-y-auto">
          <router-outlet></router-outlet>
        </main>
      </div>
    </div>
    
    <!-- Toast notifications -->
    <app-toast-container></app-toast-container>
  `,
})
export class MainLayoutComponent {
  readonly sidebarOpen = signal(true);
  
  toggleSidebar(): void {
    this.sidebarOpen.update(open => !open);
  }
  
  closeSidebar(): void {
    this.sidebarOpen.set(false);
  }
}
