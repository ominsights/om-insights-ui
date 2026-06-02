/**
 * Linked-document selection panel for a Legal matter. It keeps document status
 * labels cautious: text availability is not legal readiness.
 */
import { NgClass } from '@angular/common';
import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule, LucideIconProvider, LUCIDE_ICONS, Upload } from 'lucide-angular';
import { readableDocumentIssue } from '@shared/utils/document-issue.util';
import { LegalMatterDocumentRole, SelectOption } from '../../models/legal-matter.model';
import { MatterDocument } from '../../models/legal-matter-detail-view.model';

@Component({
  selector: 'app-matter-documents-panel',
  standalone: true,
  imports: [FormsModule, NgClass, LucideAngularModule],
  providers: [
    {
      provide: LUCIDE_ICONS,
      multi: true,
      useValue: new LucideIconProvider({ Upload }),
    },
  ],
  templateUrl: './matter-documents-panel.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MatterDocumentsPanelComponent {
  readonly documents = input<MatterDocument[]>([]);
  readonly loading = input(false);
  readonly saving = input(false);
  readonly embedded = input(false);
  readonly searchQuery = input('');
  readonly linkedDocumentIds = input<ReadonlySet<string>>(new Set<string>());
  readonly requiredDocumentIds = input<ReadonlySet<string>>(new Set<string>());
  readonly documentRoles = input<Record<string, LegalMatterDocumentRole>>({});
  readonly roleOptions = input<readonly SelectOption<LegalMatterDocumentRole>[]>([]);

  readonly searchChanged = output<string>();
  readonly documentToggled = output<{ documentId: string; checked: boolean }>();
  readonly roleChanged = output<{ documentId: string; role: LegalMatterDocumentRole | string }>();
  readonly saveRequested = output<void>();
  readonly uploadRequested = output<LegalMatterDocumentRole>();
  readonly uploadRole = signal<LegalMatterDocumentRole>('order');

  isLinked(documentId: string): boolean {
    return this.linkedDocumentIds().has(documentId);
  }

  documentRole(documentId: string): LegalMatterDocumentRole {
    return this.documentRoles()[documentId] ?? 'other';
  }

  isRequiredByWorkflow(documentId: string): boolean {
    return this.requiredDocumentIds().has(documentId);
  }

  isReady(document: MatterDocument): boolean {
    const status = String(document.status || '').trim().toLowerCase();
    return ['processed', 'completed', 'ready', 'indexed', 'available'].includes(status);
  }

  isProcessing(document: MatterDocument): boolean {
    const status = String(document.status || '').trim().toLowerCase();
    return ['uploaded', 'processing', 'queued', 'pending'].includes(status);
  }

  isFailed(document: MatterDocument): boolean {
    const status = String(document.status || '').trim().toLowerCase();
    return ['failed', 'error'].includes(status);
  }

  statusLabel(document: MatterDocument): string {
    if (this.isReady(document)) return 'Text available';
    if (this.isProcessing(document)) return 'Processing';
    if (this.isFailed(document)) return 'Text unavailable';
    return 'Unknown';
  }

  statusClass(document: MatterDocument): string {
    if (this.isReady(document)) return 'border-sky-100 bg-sky-50 text-sky-700';
    if (this.isProcessing(document)) return 'border-sky-100 bg-sky-50 text-sky-700';
    if (!this.isFailed(document)) return 'border-slate-100 bg-slate-50 text-slate-700';
    return 'border-rose-100 bg-rose-50 text-rose-700';
  }

  issueLabel(document: MatterDocument): string {
    if (this.isProcessing(document)) {
      return 'Document text is being prepared. It can be linked after processing finishes.';
    }
    if (!this.isFailed(document)) {
      return 'Document text is not available yet.';
    }
    return readableDocumentIssue(document.processingError, document.name);
  }

  onToggle(documentId: string, event: Event): void {
    const target = event.target instanceof HTMLInputElement ? event.target : null;
    this.documentToggled.emit({ documentId, checked: target?.checked ?? false });
  }

  requestUpload(): void {
    this.uploadRequested.emit(this.uploadRole());
  }
}
