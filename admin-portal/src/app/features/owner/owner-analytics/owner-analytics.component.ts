/**
 * Owner Analytics Component
 * Analytics dashboard for business owners
 */

import { Component, inject, signal, OnInit, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { BusinessService, BusinessAnalytics } from '../../../core/services/business.service';

@Component({
  selector: 'app-owner-analytics',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './owner-analytics.component.html',
  styleUrls: ['./owner-analytics.component.scss']
})
export class OwnerAnalyticsComponent implements OnInit {
  private readonly businessService = inject(BusinessService);
  
  analytics = signal<BusinessAnalytics | null>(null);
  isLoading = signal(true);
  selectedPeriod = signal('30d');
  
  periods = [
    { label: 'Today', value: '1d' },
    { label: '7 Days', value: '7d' },
    { label: '30 Days', value: '30d' },
    { label: '90 Days', value: '90d' }
  ];
  
  stats = computed(() => {
    const data = this.analytics();
    if (!data) {
      return [
        { label: 'Total Conversations', value: '-', change: 'Loading...', changeType: 'positive' },
        { label: 'Unique Customers', value: '-', change: 'Loading...', changeType: 'positive' },
        { label: 'Avg Response Time', value: '-', change: 'Loading...', changeType: 'positive' },
        { label: 'Satisfaction Score', value: '-', change: 'Loading...', changeType: 'positive' }
      ];
    }
    return [
      { label: 'Total Conversations', value: data.summary.total_conversations.toLocaleString(), change: 'Last 30 days', changeType: 'positive' },
      { label: 'Unique Customers', value: data.summary.unique_customers.toLocaleString(), change: 'Active users', changeType: 'positive' },
      { label: 'Avg Response Time', value: `${(data.summary.avg_response_time_ms / 1000).toFixed(1)}s`, change: 'Lightning fast ⚡', changeType: 'positive' },
      { label: 'Satisfaction Score', value: `${data.summary.satisfaction_score}/5`, change: 'Based on feedback', changeType: 'positive' }
    ];
  });
  
  topQuestions = computed(() => {
    const data = this.analytics();
    if (!data || !data.top_questions?.length) {
      return [
        { text: 'No data yet', count: 0, percentage: 0 }
      ];
    }
    const maxCount = data.top_questions[0]?.count || 1;
    return data.top_questions.map(q => ({
      text: q.question,
      count: q.count,
      percentage: Math.round((q.count / maxCount) * 100)
    }));
  });
  
  chartData = computed(() => {
    const data = this.analytics();
    if (!data || !data.daily_stats?.length) {
      return [
        { day: 'Mon', value: 0 },
        { day: 'Tue', value: 0 },
        { day: 'Wed', value: 0 },
        { day: 'Thu', value: 0 },
        { day: 'Fri', value: 0 },
        { day: 'Sat', value: 0 },
        { day: 'Sun', value: 0 }
      ];
    }
    const maxConversations = Math.max(...data.daily_stats.map(d => d.conversations), 1);
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    return data.daily_stats.slice(-7).map(d => {
      const date = new Date(d.date);
      return {
        day: days[date.getDay()],
        value: Math.round((d.conversations / maxConversations) * 100)
      };
    });
  });
  
  responseTimeBuckets = [
    { label: '< 1 second', percentage: 45, bgColor: 'bg-green-100', textColor: 'text-green-700' },
    { label: '1-3 seconds', percentage: 40, bgColor: 'bg-blue-100', textColor: 'text-blue-700' },
    { label: '3-5 seconds', percentage: 12, bgColor: 'bg-yellow-100', textColor: 'text-yellow-700' },
    { label: '> 5 seconds', percentage: 3, bgColor: 'bg-red-100', textColor: 'text-red-700' }
  ];
  
  ngOnInit(): void {
    this.loadAnalytics();
  }
  
  selectPeriod(period: string): void {
    this.selectedPeriod.set(period);
    this.loadAnalytics();
  }
  
  private loadAnalytics(): void {
    this.isLoading.set(true);
    
    // Calculate date range based on selected period
    const endDate = new Date().toISOString().split('T')[0];
    const startDate = this.getStartDate(this.selectedPeriod());
    
    this.businessService.getAnalytics(startDate, endDate).subscribe({
      next: (data) => {
        this.analytics.set(data);
        this.isLoading.set(false);
      },
      error: () => {
        this.analytics.set(null);
        this.isLoading.set(false);
      }
    });
  }
  
  private getStartDate(period: string): string {
    const now = new Date();
    switch (period) {
      case '1d':
        return now.toISOString().split('T')[0];
      case '7d':
        now.setDate(now.getDate() - 7);
        break;
      case '30d':
        now.setDate(now.getDate() - 30);
        break;
      case '90d':
        now.setDate(now.getDate() - 90);
        break;
    }
    return now.toISOString().split('T')[0];
  }
}
