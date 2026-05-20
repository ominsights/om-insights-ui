/**
 * Landing Page Component
 * Marketing landing page for OmInsights
 */

import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';

import { RouterLink } from '@angular/router';
import { PlanConfig } from '@core/models/subscription.model';
import { AuthService } from '@core/services/auth.service';
import { SubscriptionService } from '@core/services/subscription.service';
import {
  ArrowRight,
  Check,
  CircleAlert,
  ClipboardCheck,
  FileCheck2,
  FileSearch,
  FolderLock,
  FolderPlus,
  LucideAngularModule,
  LucideIconProvider,
  LUCIDE_ICONS,
  NotebookPen,
  RefreshCw,
  Scale,
  SearchCheck,
  ShieldCheck,
} from 'lucide-angular';

@Component({
  selector: 'app-landing',
  standalone: true,
  imports: [RouterLink, LucideAngularModule],
  providers: [
    {
      provide: LUCIDE_ICONS,
      multi: true,
      useValue: new LucideIconProvider({
        ArrowRight,
        Check,
        CircleAlert,
        ClipboardCheck,
        FileCheck2,
        FileSearch,
        FolderLock,
        FolderPlus,
        NotebookPen,
        RefreshCw,
        Scale,
        SearchCheck,
        ShieldCheck,
      }),
    },
  ],
  templateUrl: './landing.component.html',
  styleUrls: ['./landing.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class LandingComponent {
  private readonly authService = inject(AuthService);
  private readonly subscriptionService = inject(SubscriptionService);
  
  isLoggedIn = computed(() => this.authService.isAuthenticated());
  isAdmin = computed(() => this.authService.isAdmin());
  dashboardLink = computed(() => this.isAdmin() ? '/admin/dashboard' : '/my/dashboard');
  plans = this.subscriptionService.plans;
  publicPlans = computed(() => this.plans().filter(plan => plan.is_active));

  constructor() {
    this.subscriptionService.loadPlans().subscribe({ error: () => undefined });
  }

  heroStats = [
    {
      label: 'Next-date clarity',
      value: 'Less chasing',
      description: 'Court record, business, parties, timeline, and next date stay in one inspectable matter file.'
    },
    {
      label: 'Ask AI and research aids',
      value: 'Save prep time',
      description: 'Ask focused questions over your matter and papers. Use answers as a starting point, not blind advice.'
    },
    {
      label: 'Client data',
      value: 'Private workspace',
      description: 'Your chamber files stay scoped to your workspace and are never used to train public AI models.'
    }
  ];

  readinessChecks = [
    {
      status: 'Ready',
      title: 'Court timeline imported',
      detail: 'CNR record, parties, status, and next date are visible.',
      tone: 'bg-emerald-50 text-emerald-800 border-emerald-200',
      dot: 'bg-emerald-500'
    },
    {
      status: 'Review',
      title: 'Order obligations need sign-off',
      detail: 'Two AI-extracted directions are marked unreviewed.',
      tone: 'bg-amber-50 text-amber-800 border-amber-200',
      dot: 'bg-amber-500'
    },
    {
      status: 'Missing',
      title: 'Proof document not linked',
      detail: 'Affidavit draft is referenced but not attached to the matter.',
      tone: 'bg-rose-50 text-rose-800 border-rose-200',
      dot: 'bg-rose-500'
    }
  ];

  features = [
    {
      icon: 'search-check',
      title: 'Matter Readiness Desk',
      description: 'One view for court status, next date, business, linked papers, open directions, and missing proof.',
      iconClass: 'bg-emerald-50 text-emerald-700 border-emerald-100'
    },
    {
      icon: 'clipboard-check',
      title: 'Ask AI With Sources',
      description: 'Ask what is pending, what changed, or what to check next. Answers stay grounded in your matter and papers.',
      iconClass: 'bg-amber-50 text-amber-700 border-amber-100'
    },
    {
      icon: 'file-search',
      title: 'Research And Drafting Aids',
      description: 'Use focused tools for legal research, document review, and preparation notes before you take a position.',
      iconClass: 'bg-sky-50 text-sky-700 border-sky-100'
    },
    {
      icon: 'refresh-cw',
      title: 'Court Change Signals',
      description: 'Refresh a matter and see new dates, orders, status changes, court business, and stale readiness warnings.',
      iconClass: 'bg-slate-100 text-slate-800 border-slate-200'
    },
    {
      icon: 'file-check-2',
      title: 'Hearing Readiness Packet',
      description: 'A short pre-hearing brief with facts, timeline, open work, linked documents, and review status.',
      iconClass: 'bg-indigo-50 text-indigo-700 border-indigo-100'
    },
    {
      icon: 'folder-lock',
      title: 'Private Chamber Workspace',
      description: 'Your matters, papers, and client information stay scoped to your workspace and are not used to train public AI.',
      iconClass: 'bg-rose-50 text-rose-700 border-rose-100'
    }
  ];

  steps = [
    {
      number: 1,
      title: 'Import the matter',
      description: 'Paste a CNR and inspect the court record preview before anything is saved.',
      icon: 'file-search'
    },
    {
      number: 2,
      title: 'Link the real file',
      description: 'Attach pleadings, orders, affidavits, notices, and notes to the matter they belong to.',
      icon: 'folder-plus'
    },
    {
      number: 3,
      title: 'Ask, research, review',
      description: 'Ask focused questions, use research aids, resolve missing proof, and generate the hearing packet.',
      icon: 'notebook-pen'
    }
  ];

  trustPrinciples = [
    {
      label: 'Answers come with sources',
      detail: 'Ask about the matter and see where the answer came from: court history, linked papers, or saved notes.'
    },
    {
      label: 'Lawyer judgment stays final',
      detail: 'AI suggestions, obligations, and summaries stay clearly marked until you review them.'
    },
    {
      label: 'Private by default',
      detail: 'Your case papers stay in your workspace. We do not use your client data to train public AI models.'
    }
  ];

  monthlyPrice(plan: PlanConfig): string {
    if (plan.price_monthly_inr == null) {
      return 'Custom';
    }
    if (plan.price_monthly_inr === 0) {
      return 'Free';
    }
    return `INR ${plan.price_monthly_inr.toLocaleString('en-IN')}/mo`;
  }

  annualPrice(plan: PlanConfig): string {
    if (plan.price_annual_inr == null) {
      return 'Talk to us';
    }
    if (plan.price_annual_inr === 0) {
      return 'No card needed';
    }
    return `INR ${plan.price_annual_inr.toLocaleString('en-IN')}/yr`;
  }

  planPromise(plan: PlanConfig): string {
    switch (plan.plan_code) {
      case 'free':
        return 'Try OmInsights on one real matter.';
      case 'starter':
        return 'Prepare your first few active matters.';
      case 'professional':
        return 'Use readiness, Ask AI, and research aids across regular matters.';
      case 'chambers':
        return 'Share heavier usage across a small chamber.';
      default:
        return 'Custom seats, support, and integrations.';
    }
  }

  planHighlights(plan: PlanConfig): string[] {
    const limits = plan.limits;
    return [
      this.countLabel(limits['active_matters'], 'active matter', 'active matters'),
      `${this.aiActionsLabel(limits)} Ask AI questions`,
      `${this.countLabel(limits['hearing_packets_monthly'], 'hearing packet', 'hearing packets')}/month`,
      `${this.storageLabel(limits['storage_bytes'])} storage`,
    ];
  }

  isRecommended(plan: PlanConfig): boolean {
    return plan.plan_code === 'professional';
  }

  private aiActionsLabel(limits: Record<string, number | boolean>): string {
    const daily = limits['ai_actions_daily'];
    const monthly = limits['ai_actions_monthly'];
    if (typeof daily === 'number' && daily > 0) {
      return `${daily}/day`;
    }
    if (typeof monthly === 'number' && monthly > 0) {
      return `${monthly}/month`;
    }
    return 'Custom';
  }

  private limitLabel(value: number | boolean | undefined): string {
    if (value === -1 || value == null) {
      return 'Custom';
    }
    return typeof value === 'number' ? value.toLocaleString('en-IN') : String(value);
  }

  private storageLabel(value: number | boolean | undefined): string {
    if (typeof value !== 'number' || value < 0) {
      return 'Custom';
    }
    if (value >= 1024 * 1024 * 1024) {
      return `${Math.round(value / (1024 * 1024 * 1024))} GB`;
    }
    return `${Math.round(value / (1024 * 1024))} MB`;
  }

  private countLabel(value: number | boolean | undefined, singular: string, plural: string): string {
    const amount = this.limitLabel(value);
    return amount === '1' ? `${amount} ${singular}` : `${amount} ${plural}`;
  }
}
