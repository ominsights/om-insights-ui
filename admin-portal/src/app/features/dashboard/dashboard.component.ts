/**
 * Admin Dashboard Component
 * Platform overview for OmInsights admins
 * 
 * STATUS: Skeleton/TODO - Needs backend APIs
 * 
 * TODO: Required APIs to implement:
 * - GET /v1/admin/businesses/stats - Platform statistics
 * - GET /v1/admin/businesses - List all businesses (paginated)
 * - GET /v1/admin/users - List all users
 * - GET /v1/admin/analytics - Platform-wide analytics
 * 
 * TODO: Features to add:
 * - Real-time stats from backend
 * - Business approval workflow
 * - User management
 * - Platform analytics charts
 */

import { Component, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.scss']
})
export class DashboardComponent {
  // TODO: Inject AdminService and load real data
  // constructor(private adminService: AdminService) {}
  // 
  // ngOnInit() {
  //   this.adminService.getStats().subscribe(stats => {
  //     this.stats = stats;
  //   });
  // }
}
