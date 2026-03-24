/**
 * Document Chat Modal Component
 * 
 * A premium modal chat interface for chatting with a specific document.
 * Queries are scoped to a single document's chunks via the document_id filter.
 * 
 * Design:
 * - Standalone Angular 17+ component using signals
 * - Self-contained ephemeral chat state (no session persistence)
 * - Uses QueryService with document_id filter for scoped retrieval
 * - Markdown rendering via `marked` (consistent with owner-chat)
 * - Keyboard: Enter to send, Escape to close
 * - Responsive: modal on desktop, full-screen sheet on mobile
 */

import {
  Component,
  Input,
  Output,
  EventEmitter,
  inject,
  signal,
  ElementRef,
  ViewChild,
  AfterViewChecked,
  OnInit,
  HostListener
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { marked } from 'marked';
import { QueryService } from '../../../core/services/query.service';
import { AuthService } from '../../../core/services/auth.service';

interface DocChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  isLoading?: boolean;
}

@Component({
  selector: 'app-document-chat-modal',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './document-chat-modal.component.html',
  styleUrls: ['./document-chat-modal.component.scss']
})
export class DocumentChatModalComponent implements OnInit, AfterViewChecked {
  @ViewChild('messagesContainer') private messagesContainer!: ElementRef;
  @ViewChild('chatInput') private chatInput!: ElementRef;

  @Input({ required: true }) documentId!: string;
  @Input({ required: true }) documentName!: string;

  @Output() close = new EventEmitter<void>();

  private readonly queryService = inject(QueryService);
  private readonly authService = inject(AuthService);
  private readonly sanitizer = inject(DomSanitizer);

  // Markdown cache
  private markdownCache = new Map<string, SafeHtml>();

  // Chat State
  messages = signal<DocChatMessage[]>([]);
  queryText = '';
  isQuerying = signal(false);
  error = signal<string | null>(null);
  private shouldScrollToBottom = false;

  // Business context
  private businessId = '';

  // Suggested prompts (document-focused)
  suggestedPrompts = [
    { icon: '📋', text: 'Summarize the key points of this document' },
    { icon: '⚠️', text: 'What are the main risks or concerns?' },
    { icon: '📅', text: 'Are there any important dates or deadlines?' },
    { icon: '🔍', text: 'What are the key terms and conditions?' }
  ];

  // Truncated filename for header
  get shortName(): string {
    const name = this.documentName;
    if (name.length <= 40) return name;
    const ext = name.lastIndexOf('.');
    if (ext > 0) {
      const base = name.substring(0, ext);
      const extension = name.substring(ext);
      return base.substring(0, 35) + '...' + extension;
    }
    return name.substring(0, 37) + '...';
  }

  ngOnInit(): void {
    // Use AuthService directly — business_id is already available
    const user = this.authService.currentUser();
    if (user?.business_id) {
      this.businessId = user.business_id;
    }
    // Focus input on open
    setTimeout(() => this.chatInput?.nativeElement?.focus(), 200);
  }

  ngAfterViewChecked(): void {
    if (this.shouldScrollToBottom) {
      this.scrollToBottom();
      this.shouldScrollToBottom = false;
    }
  }

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    this.close.emit();
  }

  onSubmit(): void {
    if (!this.queryText.trim() || this.isQuerying()) return;

    const userMessage = this.queryText.trim();
    this.queryText = '';
    this.error.set(null);

    const userMsg: DocChatMessage = {
      id: `msg_${Date.now()}`,
      role: 'user',
      content: userMessage,
      timestamp: new Date()
    };

    const loadingMsg: DocChatMessage = {
      id: `msg_${Date.now()}_loading`,
      role: 'assistant',
      content: '',
      timestamp: new Date(),
      isLoading: true
    };

    this.messages.update(msgs => [...msgs, userMsg, loadingMsg]);
    this.shouldScrollToBottom = true;
    this.isQuerying.set(true);

    this.queryService.executeQuery(this.businessId, userMessage, {
      document_id: this.documentId
    }).subscribe({
      next: (response) => {
        this.messages.update(msgs =>
          msgs.map(m =>
            m.isLoading ? {
              id: `msg_${Date.now()}_response`,
              role: 'assistant' as const,
              content: response.data?.response || 'I couldn\'t process that request. Please try again.',
              timestamp: new Date()
            } : m
          )
        );
        this.isQuerying.set(false);
        this.shouldScrollToBottom = true;
      },
      error: (err) => {
        this.messages.update(msgs => msgs.filter(m => !m.isLoading));
        this.error.set(err.error?.message || 'Something went wrong. Please try again.');
        this.isQuerying.set(false);
      }
    });
  }

  onKeydown(event: Event): void {
    const keyEvent = event as KeyboardEvent;
    if (keyEvent.key === 'Enter' && !keyEvent.shiftKey) {
      event.preventDefault();
      this.onSubmit();
    }
  }

  useSuggestedPrompt(prompt: string): void {
    this.queryText = prompt;
    this.onSubmit();
  }

  onBackdropClick(event: MouseEvent): void {
    // Close only if clicking the backdrop itself, not the modal content
    if ((event.target as HTMLElement).classList.contains('modal-backdrop')) {
      this.close.emit();
    }
  }

  parseMarkdown(content: string): SafeHtml {
    if (!content) return '';
    const cached = this.markdownCache.get(content);
    if (cached) return cached;

    const html = marked.parse(content, { async: false, breaks: true }) as string;
    const safe = this.sanitizer.bypassSecurityTrustHtml(html);
    this.markdownCache.set(content, safe);
    return safe;
  }

  formatTime(date: Date): string {
    return new Date(date).toLocaleTimeString('en-US', {
      hour: 'numeric', minute: '2-digit', hour12: true
    });
  }

  trackByMessageId(index: number, message: DocChatMessage): string {
    return message.id;
  }

  private scrollToBottom(): void {
    try {
      const container = this.messagesContainer?.nativeElement;
      if (container) {
        container.scrollTop = container.scrollHeight;
      }
    } catch (err) {}
  }
}
