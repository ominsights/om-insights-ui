import { NgClass } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ToastService } from '@core/services/toast.service';
import { LegalMatterFormComponent } from '../../components/legal-matter-form/legal-matter-form.component';
import {
  COURT_TYPE_OPTIONS,
  CreateLegalMatterPayload,
  LegalMatter,
  LegalMatterStatus,
  MATTER_STATUS_OPTIONS,
  MATTER_TYPE_OPTIONS,
  labelForOption,
} from '../../models/legal-matter.model';
import { LegalMatterStore } from '../../stores/legal-matter.store';

type DateTone = 'overdue' | 'today' | 'upcoming' | 'none';

@Component({
  selector: 'app-legal-matter-list',
  standalone: true,
  imports: [FormsModule, RouterLink, NgClass, LegalMatterFormComponent],
  templateUrl: './legal-matter-list.component.html',
  styleUrls: ['./legal-matter-list.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LegalMatterListComponent implements OnInit {
  private readonly store = inject(LegalMatterStore);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly matters = this.store.matters;
  readonly total = this.store.total;
  readonly isLoading = this.store.isLoading;
  readonly isSaving = this.store.isSaving;

  readonly searchQuery = signal('');
  readonly statusFilter = signal<LegalMatterStatus | ''>('');
  readonly showCreateForm = signal(false);
  readonly statusOptions = MATTER_STATUS_OPTIONS;

  readonly activeCount = computed(() => this.matters().filter(matter => matter.status === 'active').length);
  readonly upcomingCount = computed(() => this.matters().filter(matter => this.dateTone(matter.next_date) === 'upcoming' || this.dateTone(matter.next_date) === 'today').length);
  readonly overdueCount = computed(() => this.matters().filter(matter => this.dateTone(matter.next_date) === 'overdue').length);

  ngOnInit(): void {
    this.loadMatters();
  }

  loadMatters(): void {
    const status = this.statusFilter();
    this.store.loadMatters({
      status: status || undefined,
      q: this.searchQuery().trim() || undefined,
      page: 1,
      page_size: 50,
    });
  }

  clearFilters(): void {
    this.searchQuery.set('');
    this.statusFilter.set('');
    this.loadMatters();
  }

  openCreateForm(): void {
    this.showCreateForm.set(true);
  }

  closeCreateForm(): void {
    this.showCreateForm.set(false);
  }

  createMatter(payload: CreateLegalMatterPayload): void {
    this.store.createMatter(payload).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: matter => {
        this.toast.success({ title: 'Matter created', message: 'The legal matter is ready.' });
        this.showCreateForm.set(false);
        void this.router.navigate(['/my/business/vertical/legal/matters', matter.matter_id]);
      },
      error: () => {
        this.toast.error({ title: 'Could not create matter', message: 'Please check the matter details and try again.' });
      },
    });
  }

  dateTone(dateValue: string | null | undefined): DateTone {
    if (!dateValue) {
      return 'none';
    }

    const today = new Date();
    const todayIso = new Date(today.getFullYear(), today.getMonth(), today.getDate()).toISOString().slice(0, 10);
    if (dateValue < todayIso) {
      return 'overdue';
    }
    if (dateValue === todayIso) {
      return 'today';
    }
    return 'upcoming';
  }

  dateChipClass(dateValue: string | null | undefined): string {
    const tone = this.dateTone(dateValue);
    if (tone === 'overdue') {
      return 'bg-rose-50 text-rose-700 border-rose-200';
    }
    if (tone === 'today') {
      return 'bg-amber-50 text-amber-800 border-amber-200';
    }
    if (tone === 'upcoming') {
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    }
    return 'bg-gray-50 text-gray-500 border-gray-200';
  }

  statusChipClass(status: LegalMatterStatus): string {
    if (status === 'active') {
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    }
    if (status === 'stayed') {
      return 'bg-amber-50 text-amber-800 border-amber-200';
    }
    if (status === 'disposed') {
      return 'bg-sky-50 text-sky-700 border-sky-200';
    }
    return 'bg-gray-50 text-gray-600 border-gray-200';
  }

  matterTypeLabel(matter: LegalMatter): string {
    return labelForOption(MATTER_TYPE_OPTIONS, matter.matter_type);
  }

  statusLabel(matter: LegalMatter): string {
    return labelForOption(MATTER_STATUS_OPTIONS, matter.status);
  }

  courtTypeLabel(matter: LegalMatter): string {
    return labelForOption(COURT_TYPE_OPTIONS, matter.court_type);
  }

  formatDate(dateValue: string | null | undefined): string {
    if (!dateValue) {
      return 'No date';
    }
    try {
      return new Date(`${dateValue}T00:00:00`).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
    } catch {
      return dateValue;
    }
  }

  primaryCaseLabel(matter: LegalMatter): string {
    return matter.case_number || matter.cnr_number || matter.case_type || this.courtTypeLabel(matter);
  }
}
