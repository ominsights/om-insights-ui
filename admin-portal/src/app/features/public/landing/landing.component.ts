/**
 * Landing Page Component
 * Marketing landing page for OmInsights
 */

import { Component, inject, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-landing',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './landing.component.html',
  styleUrls: ['./landing.component.scss']
})
export class LandingComponent {
  private readonly authService = inject(AuthService);
  
  isLoggedIn = computed(() => this.authService.isAuthenticated());
  isAdmin = computed(() => this.authService.isAdmin());
  dashboardLink = computed(() => this.isAdmin() ? '/admin/dashboard' : '/my/dashboard');

  features = [
    {
      icon: '🔍',
      title: 'Document Search',
      description: 'Search across all your documents instantly. Find what you need in seconds, not hours.',
      bgColor: 'bg-blue-100'
    },
    {
      icon: '📄',
      title: 'Smart Summaries',
      description: 'Get concise summaries of any document. Extract key points automatically.',
      bgColor: 'bg-green-100'
    },
    {
      icon: '🛠️',
      title: 'Professional Tools',
      description: 'AI tools designed for your profession. More tools added based on what you need.',
      bgColor: 'bg-purple-100'
    },
    {
      icon: '🔒',
      title: 'Your Data, Private',
      description: 'Your documents stay yours. Secure, private, and under your control.',
      bgColor: 'bg-red-100'
    },
    {
      icon: '⚡',
      title: 'Instant Answers',
      description: 'Ask questions in natural language. Get accurate answers from your own data.',
      bgColor: 'bg-yellow-100'
    },
    {
      icon: '📊',
      title: 'Gets Smarter',
      description: 'The more you use it, the better it understands your work and needs.',
      bgColor: 'bg-indigo-100'
    }
  ];

  steps = [
    {
      number: 1,
      title: 'Create Your Account',
      description: 'Sign up and select your profession. Takes just 2 minutes.',
      icon: 'user-plus'
    },
    {
      number: 2,
      title: 'Upload Your Documents',
      description: 'Upload your files - contracts, cases, reports. We process and index them.',
      icon: 'upload'
    },
    {
      number: 3,
      title: 'Start Querying',
      description: 'Ask questions, use tools, find answers. Your AI workspace is ready.',
      icon: 'search'
    }
  ];
}
