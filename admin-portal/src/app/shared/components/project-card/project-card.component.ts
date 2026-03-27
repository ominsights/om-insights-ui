import { Component, Input, Output, EventEmitter, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Project } from '@core/models/business.model';

@Component({
  selector: 'app-project-card',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './project-card.component.html',
  styleUrls: ['./project-card.component.scss']
})
export class ProjectCardComponent {
  @Input({ required: true }) project!: Project;
  @Output() previewDoc = new EventEmitter<{id: string, name: string}>();
  @Output() chatDoc = new EventEmitter<{id: string, name: string}>();
  @Output() deleteDoc = new EventEmitter<string>();
  @Output() chatProject = new EventEmitter<string>();
  @Output() uploadDoc = new EventEmitter<string>();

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
    this.chatProject.emit(this.project.id);
  }

  onUploadDoc(event: Event) {
    event.stopPropagation();
    this.uploadDoc.emit(this.project.id);
  }
}
