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
  template: `
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <!-- Header -->
      <div class="mb-8">
        <h1 class="text-3xl font-bold text-gray-900">Analytics</h1>
        <p class="text-gray-600 mt-1">See how your AI assistant is performing</p>
      </div>
      
      <!-- Time Filter -->
      <div class="flex items-center gap-2 mb-8">
        @for (period of periods; track period.value) {
          <button 
            (click)="selectPeriod(period.value)"
            class="px-4 py-2 rounded-lg font-medium transition-all"
            [class]="selectedPeriod() === period.value ? 'bg-blue-600 text-white' : 'bg-white text-gray-600 hover:bg-gray-50 border border-gray-200'"
          >
            {{ period.label }}
          </button>
        }
      </div>
      
      <!-- Stats Grid -->
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        @for (stat of stats(); track stat.label) {
          <div class="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
            <p class="text-sm text-gray-500 mb-1">{{ stat.label }}</p>
            <p class="text-3xl font-bold text-gray-900">{{ stat.value }}</p>
            <p class="text-sm mt-2" [class]="stat.changeType === 'positive' ? 'text-green-600' : 'text-red-600'">
              {{ stat.change }}
            </p>
          </div>
        }
      </div>
      
      <!-- Charts Section -->
      <div class="grid lg:grid-cols-2 gap-6 mb-8">
        <!-- Conversations Chart -->
        <div class="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
          <h3 class="font-bold text-gray-900 mb-4">Conversations Over Time</h3>
          <div class="h-64 flex items-end justify-between gap-2">
            @for (bar of chartData(); track bar.day) {
              <div class="flex-1 flex flex-col items-center gap-2">
                <div 
                  class="w-full bg-blue-500 rounded-t-lg transition-all hover:bg-blue-600"
                  [style.height.%]="bar.value"
                ></div>
                <span class="text-xs text-gray-500">{{ bar.day }}</span>
              </div>
            }
          </div>
        </div>
        
        <!-- Top Questions -->
        <div class="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
          <h3 class="font-bold text-gray-900 mb-4">Top Customer Questions</h3>
          <div class="space-y-4">
            @for (question of topQuestions(); track question.text) {
              <div class="flex items-center gap-4">
                <div class="flex-1">
                  <p class="text-gray-900 font-medium">{{ question.text }}</p>
                  <div class="mt-2 h-2 bg-gray-100 rounded-full overflow-hidden">
                    <div 
                      class="h-full bg-blue-500 rounded-full"
                      [style.width.%]="question.percentage"
                    ></div>
                  </div>
                </div>
                <span class="text-sm font-semibold text-gray-600">{{ question.count }}</span>
              </div>
            }
          </div>
        </div>
      </div>
      
      <!-- Response Time Distribution -->
      <div class="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
        <h3 class="font-bold text-gray-900 mb-4">Response Time Distribution</h3>
        <div class="grid grid-cols-4 gap-4">
          @for (bucket of responseTimeBuckets; track bucket.label) {
            <div class="text-center p-4 rounded-xl" [class]="bucket.bgColor">
              <p class="text-3xl font-bold" [class]="bucket.textColor">{{ bucket.percentage }}%</p>
              <p class="text-sm text-gray-600 mt-1">{{ bucket.label }}</p>
            </div>
          }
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
