/**
 * Landing Page Component
 * Public Legal landing page. It positions OmInsights as litigation intelligence
 * for court preparation while keeping Legal GTM copy outside authenticated Shell surfaces.
 */

import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';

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

interface FallbackPricingPlan {
  name: string;
  promise: string;
  price: string;
  note: string;
  highlights: string[];
  cta: string;
  recommended?: boolean;
}

type LeadFormTone = 'success' | 'error' | '';

const LEAD_FORM_ENDPOINT = 'https://docs.google.com/forms/d/e/1FAIpQLScEwR41A03jGxikXqxtWz4mdYCtBhimOJ1J6vubNaqjoh2x-Q/formResponse';
const LEAD_FORM_FIELD_MAP = {
  full_name: 'entry.1659241752',
  email: 'entry.1597987213',
  phone: 'entry.13752114',
  role: 'entry.715056374',
  firm: 'entry.1343436238',
} as const;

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
  leadFormSubmitting = signal(false);
  leadFormMessage = signal<{ text: string; tone: LeadFormTone }>({ text: '', tone: '' });
  fallbackPricingPlans: FallbackPricingPlan[] = [
    {
      name: 'Free',
      promise: 'Try OmInsights on one real matter.',
      price: 'No card needed',
      note: 'Start with one file',
      highlights: ['1 active matter', 'Limited focused questions', 'Source-linked packet preview'],
      cta: 'Start Free',
    },
    {
      name: 'Professional',
      promise: 'Use readiness and legal intelligence across regular matters.',
      price: 'Beta access',
      note: 'Best for active practice',
      highlights: ['More active matters', 'Higher focused-question limits', 'Hearing packets and refresh signals'],
      cta: 'Request Access',
      recommended: true,
    },
    {
      name: 'Chambers',
      promise: 'Share heavier usage across a small chamber.',
      price: 'Talk to us',
      note: 'For small teams',
      highlights: ['Shared workspace', 'Expanded storage', 'Priority onboarding'],
      cta: 'Join Waitlist',
    },
  ];

  constructor() {
    this.subscriptionService.loadPlans().subscribe({ error: () => undefined });
  }

  heroStats = [
    {
      label: 'Case understanding',
      value: 'File to facts',
      description: 'Parties, allegations, dates, stage, and linked papers are organized into one inspectable matter view.'
    },
    {
      label: 'Legal intelligence',
      value: 'Law to verify',
      description: 'Relevant sections, issues, citations, and judgments are surfaced for lawyer review before taking a position.'
    },
    {
      label: 'Court readiness',
      value: 'Risks surfaced',
      description: 'Missing documents, open directions, stale court data, and procedural gaps are visible before the next date.'
    }
  ];

  readinessChecks = [
    {
      status: 'Organized',
      title: 'Case bundle understood',
      detail: 'FIR, pleadings, orders, court record, and hearing dates are organized.',
      tone: 'bg-emerald-50 text-emerald-800 border-emerald-200',
      dot: 'bg-emerald-500'
    },
    {
      status: 'Review',
      title: 'Sections and citations to verify',
      detail: 'Relevant provisions and supporting judgments are shown for lawyer review.',
      tone: 'bg-amber-50 text-amber-800 border-amber-200',
      dot: 'bg-amber-500'
    },
    {
      status: 'Missing',
      title: 'Procedural gap flagged',
      detail: 'Proof affidavit is referenced but not linked to the matter file.',
      tone: 'bg-rose-50 text-rose-800 border-rose-200',
      dot: 'bg-rose-500'
    }
  ];

  features = [
    {
      icon: 'search-check',
      title: 'Case Understanding',
      description: 'Turn FIRs, pleadings, orders, notices, and notes into a matter view lawyers can inspect quickly.',
      iconClass: 'bg-emerald-50 text-emerald-700 border-emerald-100'
    },
    {
      icon: 'clipboard-check',
      title: 'Legal Intelligence',
      description: 'Surface sections, issues, citations, and supporting judgments to verify before argument or drafting.',
      iconClass: 'bg-amber-50 text-amber-700 border-amber-100'
    },
    {
      icon: 'file-search',
      title: 'Court Readiness Checks',
      description: 'See missing documents, open directions, stale updates, and proof gaps before the next hearing.',
      iconClass: 'bg-sky-50 text-sky-700 border-sky-100'
    },
    {
      icon: 'refresh-cw',
      title: 'Procedural Awareness',
      description: 'Track next dates, court business, status changes, orders, and risk signals in the same matter flow.',
      iconClass: 'bg-slate-100 text-slate-800 border-slate-200'
    },
    {
      icon: 'file-check-2',
      title: 'Hearing Packet',
      description: 'Build a short pre-court packet with facts, timeline, law to verify, open work, and linked sources.',
      iconClass: 'bg-indigo-50 text-indigo-700 border-indigo-100'
    },
    {
      icon: 'folder-lock',
      title: 'Private Knowledge Workspace',
      description: 'Keep matters, papers, research notes, and client information scoped to your chamber workspace.',
      iconClass: 'bg-rose-50 text-rose-700 border-rose-100'
    }
  ];

  steps = [
    {
      number: 1,
      title: 'Upload or import the case',
      description: 'Add FIRs, pleadings, orders, notices, notes, or paste a CNR to start from the real matter record.',
      icon: 'file-search'
    },
    {
      number: 2,
      title: 'Review the intelligence',
      description: 'Check case type, facts, sections, judgments to review, missing documents, and procedural risks.',
      icon: 'folder-plus'
    },
    {
      number: 3,
      title: 'Prepare before court',
      description: 'Resolve gaps, ask focused questions, capture prep notes, and build a checked hearing note.',
      icon: 'notebook-pen'
    }
  ];

  trustPrinciples = [
    {
      label: 'Facts stay inspectable',
      detail: 'Court history, uploaded papers, notes, and sources remain visible beside the preparation output.'
    },
    {
      label: 'Lawyer judgment stays final',
      detail: 'Sections, citations, risk signals, and summaries stay clearly marked for lawyer review.'
    },
    {
      label: 'Chamber data stays scoped',
      detail: 'Your case papers and client material stay inside your workspace and are not used to train public AI models.'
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
        return 'Use readiness, legal intelligence, and focused questions across regular matters.';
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
      `${this.aiActionsLabel(limits)} focused questions`,
      `${this.countLabel(limits['hearing_packets_monthly'], 'hearing packet', 'hearing packets')}/month`,
      `${this.storageLabel(limits['storage_bytes'])} storage`,
    ];
  }

  isRecommended(plan: PlanConfig): boolean {
    return plan.plan_code === 'professional';
  }

  async submitLeadRequest(event: Event): Promise<void> {
    event.preventDefault();
    const form = event.currentTarget as HTMLFormElement | null;
    if (!form) {
      return;
    }

    this.setLeadFormMessage('', '');

    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }

    const formData = new FormData(form);
    const normalizedPhone = this.normalizedIndianPhone(formData);
    if (!normalizedPhone) {
      this.setLeadFormMessage('Please enter a valid phone number with +91.', 'error');
      return;
    }
    formData.set('phone', normalizedPhone);

    if (String(formData.get('website') || '').trim()) {
      this.handleLeadFormSuccess(form);
      return;
    }

    const payload = new URLSearchParams();
    for (const [localName, googleField] of Object.entries(LEAD_FORM_FIELD_MAP)) {
      payload.append(googleField, String(formData.get(localName) || '').trim());
    }

    this.leadFormSubmitting.set(true);
    try {
      await fetch(LEAD_FORM_ENDPOINT, {
        method: 'POST',
        mode: 'no-cors',
        body: payload,
      });
      this.handleLeadFormSuccess(form);
    } catch {
      this.setLeadFormMessage('We could not submit the request. Please email hello@ominsights.in and we will schedule it manually.', 'error');
    } finally {
      this.leadFormSubmitting.set(false);
    }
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

  private normalizedIndianPhone(formData: FormData): string | null {
    const rawPhone = String(formData.get('phone') || '').trim();
    const phoneDigits = rawPhone.replace(/\D/g, '');
    const nationalPhone = phoneDigits.startsWith('91') ? phoneDigits.slice(2) : phoneDigits;
    if (nationalPhone.length < 10) {
      return null;
    }
    return `+91 ${nationalPhone}`;
  }

  private handleLeadFormSuccess(form: HTMLFormElement): void {
    form.reset();
    this.setLeadFormMessage("You're on the list. We'll reach out shortly to schedule your walkthrough.", 'success');
  }

  private setLeadFormMessage(text: string, tone: LeadFormTone): void {
    this.leadFormMessage.set({ text, tone });
  }
}
