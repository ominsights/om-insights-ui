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
      value: '< 10 seconds',
      description: 'Court record, parties, timeline, and next date — imported and inspectable instantly.'
    },
    {
      label: 'Obligation detection',
      value: 'AI finds, lawyer decides',
      description: 'Directions from orders are surfaced. Nothing is treated as final until you review it.'
    },
    {
      label: 'Hearing packet',
      value: 'Source-linked',
      description: 'Timeline, open work, documents, and citations — one view before you walk into court.'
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
      description: 'Court data, uploaded pleadings, orders, and AI answers stay tied to inspectable sources. No hallucinated citations.',
      iconClass: 'bg-emerald-50 text-emerald-700 border-emerald-100'
    },
    {
      icon: 'clipboard-check',
      title: 'Reviewed Obligation Ledger',
      description: 'AI extracts likely directions from orders. You accept, edit, dismiss, or mark "cannot determine." Nothing slips through.',
      iconClass: 'bg-amber-50 text-amber-700 border-amber-100'
    },
    {
      icon: 'refresh-cw',
      title: 'Change Signals on Refresh',
      description: 'Refresh a matter and instantly see what changed: new date, new order, status shift, or stale readiness state.',
      iconClass: 'bg-sky-50 text-sky-700 border-sky-100'
    },
    {
      icon: 'folder-lock',
      title: 'Private Matter Memory',
      description: 'Your matter context compounds over time — scoped to your workspace, never shared, never used to train models.',
      iconClass: 'bg-slate-100 text-slate-800 border-slate-200'
    },
    {
      icon: 'file-check-2',
      title: 'Hearing Readiness Packet',
      description: 'One-click packet with facts, timeline, open work, linked documents, and AI sections clearly marked as unreviewed.',
      iconClass: 'bg-indigo-50 text-indigo-700 border-indigo-100'
    },
    {
      icon: 'shield-check',
      title: 'Trust Before Automation',
      description: 'Fewer, higher-confidence suggestions over noisy AI output. Built for professionals who cannot afford to be wrong.',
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
      label: 'Every answer shows its source',
      detail: 'Court snapshots, linked documents, and AI citations remain inspectable. You never wonder where an answer came from.'
    },
    {
      label: 'AI output starts as unreviewed',
      detail: 'Obligations, summaries, and inferences carry a trust state. Lawyer sign-off is a product feature, not an afterthought.'
    },
    {
      label: '"Cannot determine" is an honest answer',
      detail: 'The system will tell you when it does not have enough information rather than inventing confidence. That is what professionals need.'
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
