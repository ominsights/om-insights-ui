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
      label: 'CNR to matter',
      value: '<10 sec preview',
      description: 'Court record first, lawyer review always.'
    },
    {
      label: 'Trust state',
      value: 'Reviewed / unreviewed',
      description: 'No AI obligation is treated as final until checked.'
    },
    {
      label: 'Hearing packet',
      value: 'Source-linked',
      description: 'Timeline, open work, documents, and citations in one view.'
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
      title: 'Source-Linked Matter Record',
      description: 'Court data, uploaded pleadings, orders, notes, and Ask AI answers stay tied to inspectable sources.',
      iconClass: 'bg-emerald-50 text-emerald-700 border-emerald-100'
    },
    {
      icon: 'clipboard-check',
      title: 'Reviewed Obligation Ledger',
      description: 'Extract likely directions from orders, then make the lawyer accept, edit, dismiss, or mark cannot determine.',
      iconClass: 'bg-amber-50 text-amber-700 border-amber-100'
    },
    {
      icon: 'refresh-cw',
      title: 'Change Signals',
      description: 'Refresh a matter and show what changed: next date, new order, status shift, or stale readiness state.',
      iconClass: 'bg-sky-50 text-sky-700 border-sky-100'
    },
    {
      icon: 'folder-lock',
      title: 'Private Matter Memory',
      description: 'Matter context compounds inside the workspace, scoped to the business and separated from other users.',
      iconClass: 'bg-slate-100 text-slate-800 border-slate-200'
    },
    {
      icon: 'file-check-2',
      title: 'Hearing Readiness Packet',
      description: 'Generate a practical packet with facts, timeline, open work, linked documents, and AI sections clearly marked.',
      iconClass: 'bg-indigo-50 text-indigo-700 border-indigo-100'
    },
    {
      icon: 'shield-check',
      title: 'Trust Before Automation',
      description: 'The product favors fewer, higher-confidence suggestions over noisy AI output that a lawyer cannot trust.',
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
      title: 'Review readiness',
      description: 'Confirm obligations, resolve missing proof, and generate a source-checkable hearing packet.',
      icon: 'notebook-pen'
    }
  ];

  trustPrinciples = [
    {
      label: 'Every answer must show its work',
      detail: 'Sources, linked documents, and court snapshots remain inspectable.'
    },
    {
      label: 'AI output is unreviewed by default',
      detail: 'Lawyer sign-off is a product state, not an afterthought.'
    },
    {
      label: 'Unknown is better than wrong',
      detail: 'The system can say cannot determine instead of inventing confidence.'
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
        return 'Experience one matter-readiness loop.';
      case 'starter':
        return 'Prepare your first few active matters.';
      case 'professional':
        return 'Run regular matter readiness for your practice.';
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
      `${this.aiActionsLabel(limits)} AI actions`,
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
