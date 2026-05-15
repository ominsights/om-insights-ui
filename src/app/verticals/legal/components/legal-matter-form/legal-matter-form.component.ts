/**
 * Legal matter create/edit form. It captures lawyer-owned matter fields and linked
 * document choices before LegalMatterStore sends mutations to Business Service.
 */
import { ChangeDetectionStrategy, Component, computed, effect, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  CLIENT_ROLE_OPTIONS,
  COURT_TYPE_OPTIONS,
  CreateLegalMatterPayload,
  LegalClientRole,
  LegalCourtType,
  LegalMatter,
  LegalMatterFormPayload,
  LegalMatterStatus,
  LegalMatterType,
  MATTER_STATUS_OPTIONS,
  MATTER_TYPE_OPTIONS,
} from '../../models/legal-matter.model';

interface LegalMatterFormValue {
  title: string;
  matter_type: LegalMatterType;
  status: LegalMatterStatus;
  court_type: LegalCourtType;
  court_name: string;
  case_type: string;
  case_number: string;
  cnr_number: string;
  filing_number: string;
  client_name: string;
  client_role: LegalClientRole;
  opponent_name: string;
  next_date: string;
  limitation_date: string;
  filing_date: string;
  practice_area: string;
  notes: string;
  tagsText: string;
}

function emptyForm(): LegalMatterFormValue {
  return {
    title: '',
    matter_type: 'litigation',
    status: 'active',
    court_type: 'district_court',
    court_name: '',
    case_type: '',
    case_number: '',
    cnr_number: '',
    filing_number: '',
    client_name: '',
    client_role: 'petitioner',
    opponent_name: '',
    next_date: '',
    limitation_date: '',
    filing_date: '',
    practice_area: '',
    notes: '',
    tagsText: '',
  };
}

function matterToForm(matter: LegalMatter): LegalMatterFormValue {
  return {
    title: matter.title ?? '',
    matter_type: matter.matter_type,
    status: matter.status,
    court_type: matter.court_type,
    court_name: matter.court_name ?? '',
    case_type: matter.case_type ?? '',
    case_number: matter.case_number ?? '',
    cnr_number: matter.cnr_number ?? '',
    filing_number: matter.filing_number ?? '',
    client_name: matter.client_name ?? '',
    client_role: matter.client_role,
    opponent_name: matter.opponent_name ?? '',
    next_date: matter.next_date ?? '',
    limitation_date: matter.limitation_date ?? '',
    filing_date: matter.filing_date ?? '',
    practice_area: matter.practice_area ?? '',
    notes: matter.notes ?? '',
    tagsText: matter.tags?.join(', ') ?? '',
  };
}

function nullableText(value: string): string | null {
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function tagsFromText(value: string): string[] {
  const seen = new Set<string>();
  const tags: string[] = [];

  for (const rawTag of value.split(',')) {
    const tag = rawTag.trim();
    const key = tag.toLowerCase();
    if (tag && !seen.has(key)) {
      seen.add(key);
      tags.push(tag);
    }
  }

  return tags;
}

import { LucideAngularModule } from 'lucide-angular';

@Component({
  selector: 'app-legal-matter-form',
  standalone: true,
  imports: [FormsModule, LucideAngularModule],
  templateUrl: './legal-matter-form.component.html',
  styleUrls: ['./legal-matter-form.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LegalMatterFormComponent {
  readonly matter = input<LegalMatter | null>(null);
  readonly isSaving = input(false);
  readonly submitLabel = input('Save matter');
  readonly showCancel = input(true);

  readonly submitMatter = output<CreateLegalMatterPayload>();
  readonly cancel = output<void>();

  readonly matterTypes = MATTER_TYPE_OPTIONS;
  readonly matterStatuses = MATTER_STATUS_OPTIONS;
  readonly courtTypes = COURT_TYPE_OPTIONS;
  readonly clientRoles = CLIENT_ROLE_OPTIONS;

  readonly form = signal<LegalMatterFormValue>(emptyForm());
  readonly submitted = signal(false);
  readonly canSubmit = computed(() => {
    const value = this.form();
    return Boolean(value.title.trim() && value.court_name.trim() && value.client_name.trim());
  });

  constructor() {
    effect(() => {
      const matter = this.matter();
      this.form.set(matter ? matterToForm(matter) : emptyForm());
      this.submitted.set(false);
    }, { allowSignalWrites: true });
  }

  updateField<K extends keyof LegalMatterFormValue>(field: K, value: LegalMatterFormValue[K]): void {
    this.form.update(current => ({ ...current, [field]: value }));
  }

  submitForm(): void {
    this.submitted.set(true);

    if (!this.canSubmit() || this.isSaving()) {
      return;
    }

    this.submitMatter.emit(this.toPayload(this.form(), this.matter()));
  }

  cancelForm(): void {
    this.submitted.set(false);
    this.cancel.emit();
  }

  isRequiredFieldMissing(field: 'title' | 'court_name' | 'client_name'): boolean {
    return this.submitted() && !this.form()[field].trim();
  }

  private toPayload(value: LegalMatterFormValue, matter: LegalMatter | null): LegalMatterFormPayload {
    return {
      title: value.title.trim(),
      matter_type: value.matter_type,
      status: value.status,
      court_type: value.court_type,
      court_name: value.court_name.trim(),
      case_type: nullableText(value.case_type),
      case_number: nullableText(value.case_number),
      cnr_number: nullableText(value.cnr_number),
      filing_number: nullableText(value.filing_number),
      client_name: value.client_name.trim(),
      client_role: value.client_role,
      opponent_name: nullableText(value.opponent_name),
      next_date: nullableText(value.next_date),
      limitation_date: nullableText(value.limitation_date),
      filing_date: nullableText(value.filing_date),
      linked_project_id: matter?.linked_project_id ?? null,
      linked_document_ids: matter?.linked_document_ids ?? [],
      practice_area: nullableText(value.practice_area),
      notes: nullableText(value.notes),
      tags: tagsFromText(value.tagsText),
    };
  }
}
