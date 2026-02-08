/**
 * Owner Chat Component
 * Beautiful, focused AI chat interface for SMB owners
 * 
 * Features:
 * - Clean, distraction-free chat UI
 * - Session management with sidebar
 * - Conversation history
 * - Smooth animations
 */

import { Component, inject, signal, computed, OnInit, ElementRef, ViewChild, AfterViewChecked } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { QueryService, QueryHistoryItem } from '../../../core/services/query.service';
import { BusinessService } from '../../../core/services/business.service';
import { AuthService } from '../../../core/services/auth.service';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  isLoading?: boolean;
}

interface ChatSession {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: Date;
  updatedAt: Date;
}

@Component({
  selector: 'app-owner-chat',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './owner-chat.component.html',
  styleUrls: ['./owner-chat.component.scss']
})
export class OwnerChatComponent implements OnInit, AfterViewChecked {
  @ViewChild('messagesContainer') private messagesContainer!: ElementRef;
  @ViewChild('queryInput') private queryInput!: ElementRef;

  private readonly queryService = inject(QueryService);
  private readonly businessService = inject(BusinessService);
  private readonly authService = inject(AuthService);

  // UI State
  queryText = '';
  showSidebar = signal(true);
  isQuerying = this.queryService.isQuerying;
  error = signal<string | null>(null);
  private shouldScrollToBottom = false;

  // Session State
  sessions = signal<ChatSession[]>([]);
  activeSessionId = signal<string | null>(null);
  
  // Business State
  businessId = signal<string>('');

  // Computed
  activeSession = computed(() => {
    const id = this.activeSessionId();
    return this.sessions().find(s => s.id === id) || null;
  });

  messages = computed(() => this.activeSession()?.messages || []);

  firstName = computed(() => {
    const name = this.authService.currentUser()?.name || 'there';
    return name.split(' ')[0];
  });

  // Suggested prompts for empty state
  suggestedPrompts = [
    { icon: '📊', text: 'What insights can you give me about my business?' },
    { icon: '📈', text: 'How can I improve my operations?' },
    { icon: '💡', text: 'What are the key trends I should know about?' },
    { icon: '🔍', text: 'Help me analyze my recent performance' }
  ];

  ngOnInit(): void {
    this.loadBusiness();
    this.loadSessions();
  }

  ngAfterViewChecked(): void {
    if (this.shouldScrollToBottom) {
      this.scrollToBottom();
      this.shouldScrollToBottom = false;
    }
  }

  private loadBusiness(): void {
    this.businessService.getMyBusiness().subscribe({
      next: (business) => {
        if (business?.business_id) {
          this.businessId.set(business.business_id);
        }
      }
    });
  }

  private loadSessions(): void {
    // Load from localStorage for persistence
    const saved = localStorage.getItem('om_chat_sessions');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        this.sessions.set(parsed.map((s: any) => ({
          ...s,
          createdAt: new Date(s.createdAt),
          updatedAt: new Date(s.updatedAt),
          messages: s.messages.map((m: any) => ({
            ...m,
            timestamp: new Date(m.timestamp)
          }))
        })));
        
        // Set active session to most recent
        if (parsed.length > 0) {
          this.activeSessionId.set(parsed[0].id);
        }
      } catch (e) {
        this.createNewSession();
      }
    } else {
      this.createNewSession();
    }
  }

  private saveSessions(): void {
    localStorage.setItem('om_chat_sessions', JSON.stringify(this.sessions()));
  }

  createNewSession(): void {
    const newSession: ChatSession = {
      id: `session_${Date.now()}`,
      title: 'New Chat',
      messages: [],
      createdAt: new Date(),
      updatedAt: new Date()
    };

    this.sessions.update(sessions => [newSession, ...sessions]);
    this.activeSessionId.set(newSession.id);
    this.queryService.newSession();
    this.saveSessions();
    
    // Focus input
    setTimeout(() => this.queryInput?.nativeElement?.focus(), 100);
  }

  selectSession(sessionId: string): void {
    this.activeSessionId.set(sessionId);
    this.error.set(null);
    this.shouldScrollToBottom = true;
  }

  deleteSession(sessionId: string, event: Event): void {
    event.stopPropagation();
    
    this.sessions.update(sessions => sessions.filter(s => s.id !== sessionId));
    
    // If deleted active session, switch to another or create new
    if (this.activeSessionId() === sessionId) {
      const remaining = this.sessions();
      if (remaining.length > 0) {
        this.activeSessionId.set(remaining[0].id);
      } else {
        this.createNewSession();
      }
    }
    
    this.saveSessions();
  }

  onSubmit(): void {
    if (!this.queryText.trim() || this.isQuerying()) return;

    const userMessage = this.queryText.trim();
    this.queryText = '';
    this.error.set(null);

    // Ensure we have an active session
    if (!this.activeSessionId()) {
      this.createNewSession();
    }

    // Add user message
    const userMsg: ChatMessage = {
      id: `msg_${Date.now()}`,
      role: 'user',
      content: userMessage,
      timestamp: new Date()
    };

    // Add loading message for assistant
    const loadingMsg: ChatMessage = {
      id: `msg_${Date.now()}_loading`,
      role: 'assistant',
      content: '',
      timestamp: new Date(),
      isLoading: true
    };

    this.updateActiveSession(session => ({
      ...session,
      messages: [...session.messages, userMsg, loadingMsg],
      title: session.messages.length === 0 ? this.generateTitle(userMessage) : session.title,
      updatedAt: new Date()
    }));

    this.shouldScrollToBottom = true;

    // Send to Context Engine
    this.queryService.executeQuery(this.businessId(), userMessage).subscribe({
      next: (response) => {
        // Replace loading message with actual response
        this.updateActiveSession(session => ({
          ...session,
          messages: session.messages.map(m => 
            m.isLoading ? {
              id: `msg_${Date.now()}_response`,
              role: 'assistant' as const,
              content: response.data?.response || 'I apologize, but I couldn\'t process that request.',
              timestamp: new Date()
            } : m
          ),
          updatedAt: new Date()
        }));
        this.saveSessions();
        this.shouldScrollToBottom = true;
      },
      error: (err) => {
        // Remove loading message and show error
        this.updateActiveSession(session => ({
          ...session,
          messages: session.messages.filter(m => !m.isLoading)
        }));
        this.error.set(err.error?.message || 'Something went wrong. Please try again.');
      }
    });
  }

  onKeydown(event: Event): void {
    const keyEvent = event as KeyboardEvent;
    if (!keyEvent.shiftKey) {
      event.preventDefault();
      this.onSubmit();
    }
  }

  useSuggestedPrompt(prompt: string): void {
    this.queryText = prompt;
    this.onSubmit();
  }

  private updateActiveSession(updater: (session: ChatSession) => ChatSession): void {
    const activeId = this.activeSessionId();
    if (!activeId) return;

    this.sessions.update(sessions => 
      sessions.map(s => s.id === activeId ? updater(s) : s)
    );
  }

  private generateTitle(message: string): string {
    // Generate a short title from the first message
    const words = message.split(' ').slice(0, 5).join(' ');
    return words.length > 30 ? words.substring(0, 30) + '...' : words;
  }

  private scrollToBottom(): void {
    try {
      const container = this.messagesContainer?.nativeElement;
      if (container) {
        container.scrollTop = container.scrollHeight;
      }
    } catch (err) {}
  }

  toggleSidebar(): void {
    this.showSidebar.update(v => !v);
  }

  formatTime(date: Date): string {
    return new Date(date).toLocaleTimeString('en-US', { 
      hour: 'numeric', 
      minute: '2-digit',
      hour12: true 
    });
  }

  formatDate(date: Date): string {
    const d = new Date(date);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    if (d.toDateString() === today.toDateString()) {
      return 'Today';
    } else if (d.toDateString() === yesterday.toDateString()) {
      return 'Yesterday';
    } else {
      return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    }
  }

  trackByMessageId(index: number, message: ChatMessage): string {
    return message.id;
  }

  trackBySessionId(index: number, session: ChatSession): string {
    return session.id;
  }
}
