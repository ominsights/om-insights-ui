/**
 * Landing Page Component
 * Marketing landing page for OmInsights
 */

import { ChangeDetectionStrategy, Component, inject, computed } from '@angular/core';

import { RouterLink } from '@angular/router';
import { AuthService } from '@core/services/auth.service';

@Component({
  selector: 'app-landing',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './landing.component.html',
  styleUrls: ['./landing.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class LandingComponent {
  private readonly authService = inject(AuthService);
  
  isLoggedIn = computed(() => this.authService.isAuthenticated());
  isAdmin = computed(() => this.authService.isAdmin());
  dashboardLink = computed(() => this.isAdmin() ? '/admin/dashboard' : '/my/dashboard');

  features = [
    {
      icon: '⚖️',
      title: 'Case Document Analysis',
      description: 'Ask questions across FIRs, judgments, contracts, and case files. Court-data-backed answers, not hallucinations.',
      bgColor: 'bg-amber-50'
    },
    {
      icon: '📋',
      title: 'Matter Readiness Packets',
      description: 'Import a CNR and get a prepare-for-hearing packet: open obligations, timeline changes, linked documents, missing proof.',
      bgColor: 'bg-blue-50'
    },
    {
      icon: '🔍',
      title: 'eCourts Data + Your Documents',
      description: 'Court records meet your uploaded pleadings and orders. Everything in one verified, source-linked workspace.',
      bgColor: 'bg-indigo-50'
    },
    {
      icon: '🔒',
      title: 'Private. Never Trained On.',
      description: 'Your case files never leave your workspace. No shared models. No client data used for AI training. Ever.',
      bgColor: 'bg-rose-50'
    },
    {
      icon: '📅',
      title: 'Change Signals After Every Refresh',
      description: 'Refresh a matter and instantly see what changed — new orders, date shifts, status updates.',
      bgColor: 'bg-emerald-50'
    },
    {
      icon: '✅',
      title: 'Reviewed, Not Just Generated',
      description: 'AI extracts obligations from court orders. You review, verify, dismiss, or edit. Nothing is marked done without your sign-off.',
      bgColor: 'bg-purple-50'
    }
  ];

  steps = [
    {
      number: 1,
      title: 'Create Your Account',
      description: 'Sign up as a lawyer or law firm. Takes 2 minutes. No credit card.',
      icon: 'user-plus'
    },
    {
      number: 2,
      title: 'Import a CNR',
      description: 'Paste your first CNR number. We pull the court record, timeline, orders, and parties from eCourtsIndia.',
      icon: 'upload'
    },
    {
      number: 3,
      title: 'Prepare for Your Next Hearing',
      description: 'Review obligations, link documents, and generate a hearing-ready packet — source-backed and exportable.',
      icon: 'search'
    }
  ];
}
