/**
 * Shared project summary card used by workspace project surfaces to show project
 * identity, document counts, timestamps, and owner actions.
 */
import { Component, input, output, signal } from '@angular/core';

import { Project } from '@core/models/business.model';
import { readableDocumentIssue } from '@shared/utils/document-issue.util';

@Component({
  selector: 'app-project-card',
  standalone: true,
  imports: [],
  templateUrl: './project-card.component.html',
  styleUrls: ['./project-card.component.scss']
})
export class ProjectCardComponent {
  readonly project = input.required<Project>();
  readonly previewDoc = output<{id: string, name: string}>();
  readonly chatDoc = output<{id: string, name: string}>();
  readonly deleteDoc = output<string>();
  readonly chatProject = output<string>();
  readonly uploadDoc = output<string>();
  readonly deleteProject = output<string>();

  isExpanded = signal(false);

  toggleExpand(): void {
    this.isExpanded.update(v => !v);
  }

  onPreview(id: string, name: string, event: Event) {
    event.stopPropagation();
    this.previewDoc.emit({ id, name });
  }

  onChat(id: string, name: string, event: Event) {
    event.stopPropagation();
    this.chatDoc.emit({ id, name });
  }

  onDelete(id: string, event: Event) {
    event.stopPropagation();
    this.deleteDoc.emit(id);
  }

  onProjectChat(event: Event) {
    event.stopPropagation();
    this.chatProject.emit(this.project().id);
  }

  onUploadDoc(event: Event) {
    event.stopPropagation();
    this.uploadDoc.emit(this.project().id);
  }

  onDeleteProject(event: Event) {
    event.stopPropagation();
    this.deleteProject.emit(this.project().id);
  }

  isDocumentReady(doc: Project['documents'][number]): boolean {
    return ['ready', 'completed', 'processed'].includes(this.normalizeStatus(doc.status));
  }

  isDocumentProcessing(doc: Project['documents'][number]): boolean {
    return ['uploaded', 'processing', 'queued', 'pending'].includes(this.normalizeStatus(doc.status));
  }

  isDocumentFailed(doc: Project['documents'][number]): boolean {
    return ['failed', 'error'].includes(this.normalizeStatus(doc.status));
  }

  documentStatusLabel(doc: Project['documents'][number]): string {
    const status = this.normalizeStatus(doc.status);
    if (this.isDocumentReady(doc)) return 'Ready';
    if (this.isDocumentProcessing(doc)) return 'Processing';
    if (this.isDocumentFailed(doc)) return 'Text unavailable';
    return 'Unknown';
  }

  documentStatusClass(doc: Project['documents'][number]): string {
    if (this.isDocumentReady(doc)) return 'bg-emerald-50 text-emerald-700 border-emerald-100';
    if (this.isDocumentProcessing(doc)) return 'bg-sky-50 text-sky-700 border-sky-100';
    if (!this.isDocumentFailed(doc)) return 'bg-slate-50 text-slate-700 border-slate-100';
    return 'bg-rose-50 text-rose-700 border-rose-100';
  }

  documentAttentionMessage(doc: Project['documents'][number]): string {
    if (this.isDocumentProcessing(doc)) {
      return 'Document text is being prepared.';
    }
    if (!this.isDocumentFailed(doc)) {
      return 'Document text is not available yet.';
    }
    return readableDocumentIssue(doc.processingError, doc.name);
  }

  documentActionTitle(doc: Project['documents'][number], action: 'preview' | 'chat'): string {
    if (this.isDocumentReady(doc)) {
      return action === 'preview' ? 'Preview enriched document' : 'Chat with document';
    }
    return this.documentAttentionMessage(doc);
  }

  private normalizeStatus(status: string | undefined): string {
    return (status || 'ready').toLowerCase().trim();
  }
}
