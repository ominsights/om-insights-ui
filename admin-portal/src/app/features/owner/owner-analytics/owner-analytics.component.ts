/**
 * Owner Analytics Component
 * Analytics dashboard for business owners
 */

import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';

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
            (click)="selectedPeriod = period.value"
            class="px-4 py-2 rounded-lg font-medium transition-all"
            [class]="selectedPeriod === period.value ? 'bg-blue-600 text-white' : 'bg-white text-gray-600 hover:bg-gray-50 border border-gray-200'"
          >
            {{ period.label }}
          </button>
        }
      </div>
      
      <!-- Stats Grid -->
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        @for (stat of stats; track stat.label) {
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
            @for (bar of chartData; track bar.day) {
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
            @for (question of topQuestions; track question.text) {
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
export class OwnerAnalyticsComponent {
  selectedPeriod = '7d';
  
  periods = [
    { label: 'Today', value: '1d' },
    { label: '7 Days', value: '7d' },
    { label: '30 Days', value: '30d' },
    { label: '90 Days', value: '90d' }
  ];
  
  stats = [
    { label: 'Total Conversations', value: '1,234', change: '+12% vs last period', changeType: 'positive' },
    { label: 'Unique Customers', value: '456', change: '+8% vs last period', changeType: 'positive' },
    { label: 'Avg Response Time', value: '2.3s', change: '-0.5s improvement', changeType: 'positive' },
    { label: 'Resolution Rate', value: '94%', change: '+2% vs last period', changeType: 'positive' }
  ];
  
  chartData = [
    { day: 'Mon', value: 60 },
    { day: 'Tue', value: 75 },
    { day: 'Wed', value: 85 },
    { day: 'Thu', value: 70 },
    { day: 'Fri', value: 90 },
    { day: 'Sat', value: 100 },
    { day: 'Sun', value: 65 }
  ];
  
  topQuestions = [
    { text: 'Menu & Pricing', count: 234, percentage: 100 },
    { text: 'Opening Hours', count: 189, percentage: 80 },
    { text: 'Location & Directions', count: 156, percentage: 66 },
    { text: 'Delivery Options', count: 123, percentage: 52 },
    { text: 'Reservations', count: 98, percentage: 42 }
  ];
  
  responseTimeBuckets = [
    { label: '< 1 second', percentage: 45, bgColor: 'bg-green-100', textColor: 'text-green-700' },
    { label: '1-3 seconds', percentage: 40, bgColor: 'bg-blue-100', textColor: 'text-blue-700' },
    { label: '3-5 seconds', percentage: 12, bgColor: 'bg-yellow-100', textColor: 'text-yellow-700' },
    { label: '> 5 seconds', percentage: 3, bgColor: 'bg-red-100', textColor: 'text-red-700' }
  ];
}
